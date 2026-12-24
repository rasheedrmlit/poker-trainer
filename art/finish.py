"""Turns raw renders into the images the client ships.

    python art/finish.py <work dir>

The table is rendered once per shape with neutral cloth and wood; both are
tinted here for every felt theme in client/src/utils/feltThemes.js.
"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = f'{sys.argv[1]}/raw'
OUT = f'{ROOT}/client/src/assets/art'
os.makedirs(OUT, exist_ok=True)


def to_linear(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def load(name):
    return np.asarray(Image.open(f'{RAW}/{name}.png').convert('RGBA'), np.float32) / 255


def color(hexcode):
    return to_linear(np.array([int(hexcode[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32))


def contrast(rgb, amount=0.35, saturation=1.12):
    s = rgb * rgb * (3 - 2 * rgb)
    rgb = rgb * (1 - amount) + s * amount
    grey = rgb.mean(axis=2, keepdims=True)
    return np.clip(grey + (rgb - grey) * saturation, 0, 1)


def save(name, rgb, alpha=None, width=None, quality=86):
    data = rgb if alpha is None else np.dstack([rgb, alpha])
    im = Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8))
    if width and width < im.width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', quality=quality, method=6, alpha_quality=80)


def themes():
    source = open(f'{ROOT}/client/src/utils/feltThemes.js').read()
    grab = lambda key: re.findall(rf"\b{key}: '([^']+)'", source)
    return zip(grab('id'), grab('felt'), grab('feltLight'), grab('rail'), grab('railLight'))


meta = {}
for shape in ('square', 'wide', 'long'):
    if not os.path.exists(f'{RAW}/table-{shape}-mask.png'):
        continue
    meta[shape] = {k: round(v, 4) for k, v in json.load(open(f'{RAW}/table-{shape}.json')).items()}
    im, mask = load(f'table-{shape}'), load(f'table-{shape}-mask')
    light = to_linear(im[..., :3])
    cloth, wood = mask[..., :1], mask[..., 1:2]
    h, w = light.shape[:2]
    m = meta[shape]
    y, x = np.mgrid[0:h, 0:w]
    r = np.hypot((x / w - m['x']) / m['rx'], (y / h - m['y']) / m['ry'])[..., None]
    pool = 1.18 - 0.62 * np.clip(r, 0, 1) ** 2.2  # lamp falloff towards the rail
        # The shadow has to be gone before the image ends
    edge = np.minimum(np.minimum(x / w, 1 - x / w), np.minimum(y / h, 1 - y / h))
    fade = np.clip(edge / 0.045, 0, 1)
    alpha = im[..., 3] * np.where(r[..., 0] > 1.1, fade * fade * (3 - 2 * fade), 1)
    for theme, felt, felt_light, rail, rail_light in themes():
        tint = color(felt) * 0.65 + color(felt_light) * 0.35
        grain = color(rail) * 0.7 + color(rail_light) * 0.3 + 0.01
        out = light * (1 - cloth - wood) + light * cloth * tint * 2.15 * pool + light * wood * grain * 1.5
        save(f'table-{shape}-{theme}', contrast(to_srgb(out), 0.3, 0.84), alpha, quality=84)

for f in sorted(os.listdir(RAW)):
    name = f[:-4]
    if f.startswith(('chip-', 'button-')) and f.endswith('.png'):
        im = load(name)
        save(name, contrast(im[..., :3], 0.55, 1.2), im[..., 3], quality=90)

for name in ('silver', 'gold', 'crown'):
    if os.path.exists(f'{RAW}/trophy-{name}.png'):
        im = load(f'trophy-{name}')
        save(f'trophy-{name}', contrast(im[..., :3], 0.25, 1.05), im[..., 3], quality=88)

for f in sorted(os.listdir(f'{sys.argv[1]}/cards')):
    im = Image.open(f'{sys.argv[1]}/cards/{f}').convert('RGB')
    im.save(f'{OUT}/{f[:-4]}.webp', quality=88, method=6, exact=True)

if os.path.exists(f'{RAW}/floor.png'):
    im = load('floor')[..., :3]
    save('floor', np.clip((im * np.array([1.22, 0.86, 0.80]) - 0.035) * 0.95, 0, 1), quality=92)

if os.path.exists(f'{RAW}/hero.png'):
    save('hero', contrast(load('hero')[..., :3], 0.4, 1.06), quality=86)

if meta:
    json.dump(meta, open(f'{OUT}/tables.json', 'w'), indent=2)
