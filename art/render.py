"""Renders the game's artwork with Blender (Cycles).

    python art/render.py <work dir> table|chips|buttons|floor|hero|trophies [names...] [--draft]

Needs Python 3.11 with `bpy==4.5.*` and `pillow`. <work dir>/tmp must hold
bodoni.ttf and barlow.ttf; see art/README.md. Raw renders
land in <work dir>/raw, and art/finish.py turns them into client/src/assets/art.
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont

WORK, WHAT, *NAMES = [a for a in sys.argv[1:] if not a.startswith('--')]
DRAFT = '--draft' in sys.argv
TMP, RAW = f'{WORK}/tmp', f'{WORK}/raw'
os.makedirs(RAW, exist_ok=True)


# ---------------------------------------------------------------- scene helpers

def reset(width, height, samples, transparent=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = max(16, samples // 6) if DRAFT else samples
    s.cycles.use_denoising = True
    s.cycles.sample_clamp_indirect = 4
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.resolution_percentage = 50 if DRAFT else 100
    s.render.film_transparent = transparent
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '16'
    s.world = bpy.data.worlds.new('world')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.6, 0.8, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.08
    return s


def render(name):
    bpy.context.scene.render.filepath = f'{RAW}/{name}.png'
    bpy.ops.render.render(write_still=True)


def srgb(hexcode):
    c = [int(hexcode[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def material(name, color=(0.5, 0.5, 0.5, 1), rough=0.5, metal=0.0, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.12
    b.inputs['Sheen Weight'].default_value = sheen
    return m, m.node_tree, b


def bump(tree, bsdf, source, strength, distance=0.01):
    n = tree.nodes.new('ShaderNodeBump')
    n.inputs['Strength'].default_value = strength
    n.inputs['Distance'].default_value = distance
    tree.links.new(source, n.inputs['Height'])
    tree.links.new(n.outputs['Normal'], bsdf.inputs['Normal'])


def coords(tree, scale=(1, 1, 1), kind='Object'):
    t, m = tree.nodes.new('ShaderNodeTexCoord'), tree.nodes.new('ShaderNodeMapping')
    m.inputs['Scale'].default_value = scale
    tree.links.new(t.outputs[kind], m.inputs['Vector'])
    return m.outputs['Vector']


def image_node(tree, path, vector=None, data=False):
    n = tree.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(path)
    n.extension = 'EXTEND'
    if data:
        n.image.colorspace_settings.name = 'Non-Color'
    if vector:
        tree.links.new(vector, n.inputs['Vector'])
    return n


def area(location, target, size, power, color=(1, 1, 1), size_y=None):
    data = bpy.data.lights.new('area', 'AREA')
    data.shape = 'RECTANGLE' if size_y else 'DISK'
    data.size, data.energy, data.color = size, power, color
    if size_y:
        data.size_y = size_y
    o = bpy.data.objects.new('area', data)
    o.location = location
    o.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    return o


def camera(location, target, lens=85, ortho=None):
    data = bpy.data.cameras.new('cam')
    data.lens = lens
    if ortho:
        data.type, data.ortho_scale = 'ORTHO', ortho
    o = bpy.data.objects.new('cam', data)
    o.location = location
    o.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def mesh(name, verts, faces, mat, smooth=True, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new()
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    me.materials.append(mat)
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def lathe(name, profile, mat, steps=128, sharp=35):
    """Revolve a (radius, z) profile around the z axis."""
    verts, faces = [], []
    n = len(profile)
    for i in range(steps):
        t = 2 * math.pi * i / steps
        verts += [(r * math.cos(t), r * math.sin(t), z) for r, z in profile]
        for k in range(n - 1):
            a, b = i * n + k, ((i + 1) % steps) * n + k
            faces.append((a, b, b + 1, a + 1))
    o = mesh(name, verts, faces, mat)
    o.data.set_sharp_from_angle(angle=math.radians(sharp))
    return o


def disc(name, radius, z, mat, steps=128):
    verts = [(0, 0, z)] + [(radius * math.cos(2 * math.pi * i / steps), radius * math.sin(2 * math.pi * i / steps), z) for i in range(steps)]
    faces = [(0, i + 1, (i + 1) % steps + 1) for i in range(steps)]
    uvs = [(0.5 + v[0] / radius / 2, 0.5 + v[1] / radius / 2) for v in verts]
    return mesh(name, verts, faces, mat, uvs=uvs)


# ----------------------------------------------------------------------- table

FELT_B = 2.4       # half depth of the felt
WOOD, RAIL = 0.2, 0.50
TILT = math.radians(33)


def ellipse(a, b, offset, t):
    """A point `offset` outside the ellipse, along its normal."""
    nx, ny = math.cos(t) / a, math.sin(t) / b
    d = math.hypot(nx, ny)
    return a * math.cos(t) + offset * nx / d, b * math.sin(t) + offset * ny / d


def ring(name, a, b, profile, mat, steps=360, sharp=None):
    verts, faces, uvs = [], [], []
    n = len(profile)
    for i in range(steps):
        t = 2 * math.pi * i / steps
        for k, (off, z) in enumerate(profile):
            verts.append((*ellipse(a, b, off, t), z))
            uvs.append((i / steps, k / (n - 1)))
        for k in range(n - 1):
            p, q = i * n + k, ((i + 1) % steps) * n + k
            faces.append((p, p + 1, q + 1, q))
    o = mesh(name, verts, faces, mat, uvs=uvs)
    if sharp:
        o.data.set_sharp_from_angle(angle=math.radians(sharp))
    return o



def suit_shape(draw, suit, cx, cy, r, fill):
    """Draws a suit pip from circles and polygons."""
    c = lambda x, y, q: draw.ellipse((cx + x * r - q * r, cy + y * r - q * r, cx + x * r + q * r, cy + y * r + q * r), fill=fill)
    p = lambda pts: draw.polygon([(cx + x * r, cy + y * r) for x, y in pts], fill=fill)
    if suit == 'd':
        p([(0, -1), (0.72, 0), (0, 1), (-0.72, 0)])
    elif suit == 'h':
        c(-0.44, -0.35, 0.48), c(0.44, -0.35, 0.48), p([(-0.88, -0.12), (0.88, -0.12), (0, 0.98)])
    elif suit == 's':
        c(-0.44, 0.22, 0.46), c(0.44, 0.22, 0.46), p([(-0.86, 0.05), (0.86, 0.05), (0, -1)]), p([(0, 0.2), (0.32, 1), (-0.32, 1)])
    else:
        c(0, -0.5, 0.45), c(-0.5, 0.2, 0.45), c(0.5, 0.2, 0.45), p([(0, -0.1), (0.32, 1), (-0.32, 1)])


def felt_texture(a, b, path):
    """Greyscale print for the cloth; art/finish.py tints it per theme."""
    px = 420
    w, h = round(2 * a * px), round(2 * b * px)
    base, tone, line = 150, 157, 214
    im = Image.new('L', (w, h), base)
    d = ImageDraw.Draw(im)
    step = 74
    for row, y in enumerate(range(0, h + step, step)):  # woven suit pattern
        for col, x in enumerate(range(-(row % 2) * step // 2, w + step, step)):
            suit_shape(d, 'shcd'[(col + row * 2) % 4], x, y, 13, tone)
    # Betting line
    pts = lambda off: [((x + a) * px, (b - y) * px) for x, y in (ellipse(a, b, off, 2 * math.pi * i / 720) for i in range(721))]
    d.line(pts(-0.60), fill=line, width=11, joint='curve')
    d.line(pts(-0.655), fill=188, width=4, joint='curve')
    im.save(path)


def table(name, aspect):
    """`aspect` is the on-screen width / height of the rail's centre line."""
    b = FELT_B
    mid = WOOD + RAIL / 2
    a = aspect * math.cos(TILT) * (b + mid) - mid
    width = 1900
    s = reset(width, round(width / aspect * 1.12), 64)

    felt_texture(a, b, f'{TMP}/felt-{name}.png')
    felt, tree, bsdf = material('felt', rough=0.95, sheen=0.25)
    print_ = image_node(tree, f'{TMP}/felt-{name}.png', coords(tree, kind='UV'))
    tree.links.new(print_.outputs['Color'], bsdf.inputs['Base Color'])
    fuzz = tree.nodes.new('ShaderNodeTexNoise')
    fuzz.inputs['Scale'].default_value = 160
    fuzz.inputs['Detail'].default_value = 6
    tree.links.new(coords(tree), fuzz.inputs['Vector'])
    bump(tree, bsdf, fuzz.outputs['Fac'], 0.35, 0.006)
    steps = 360
    verts = [(0, 0, 0)] + [(*ellipse(a, b, 0.02, 2 * math.pi * i / steps), 0) for i in range(steps)]
    cloth = mesh('felt', verts, [(0, i + 1, (i + 1) % steps + 1) for i in range(steps)], felt,
                 uvs=[(0.5 + v[0] / a / 2, 0.5 + v[1] / b / 2) for v in verts])

    wood, tree, bsdf = material('wood', rough=0.42, coat=0.35)
    grain = tree.nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 1
    grain.inputs['Detail'].default_value = 9
    grain.inputs['Distortion'].default_value = 0.5
    tree.links.new(coords(tree, (26, 9, 1), 'UV'), grain.inputs['Vector'])
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.3, (0.22, 0.22, 0.22, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.72, (0.7, 0.7, 0.7, 1)
    tree.links.new(grain.outputs['Fac'], ramp.inputs['Fac'])
    tree.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])

    brass, *_ = material('brass', (0.86, 0.58, 0.22, 1), rough=0.2, metal=1)
    leather, tree, bsdf = material('leather', (0.016, 0.015, 0.016, 1), rough=0.4)
    bsdf.inputs['Specular IOR Level'].default_value = 0.6
    cells = tree.nodes.new('ShaderNodeTexVoronoi')
    cells.inputs['Scale'].default_value = 34
    cells.feature = 'DISTANCE_TO_EDGE'
    tree.links.new(coords(tree), cells.inputs['Vector'])
    bump(tree, bsdf, cells.outputs['Distance'], 0.28, 0.02)
    thread, *_ = material('thread', (0.42, 0.33, 0.2, 1), rough=0.7)

    wood_ring = ring('wood', a, b, [(0.03, -0.05), (0.03, 0.05), (0.045, 0.065), (WOOD - 0.02, 0.085), (WOOD, 0.05)], wood, sharp=40)
    ring('trim', a, b, [(-0.012, -0.02), (-0.012, 0.05), (-0.004, 0.062), (0.022, 0.062), (0.032, 0.05), (0.032, 0)], brass, sharp=40)
    ring('trim2', a, b, [(WOOD - 0.03, 0.05), (WOOD - 0.03, 0.10), (WOOD - 0.02, 0.112), (WOOD + 0.01, 0.112), (WOOD + 0.02, 0.09)], brass, sharp=40)

    # Padded rail: a cushion with a seam groove near its inner edge
    pad = []
    for k in range(41):
        u = k / 40
        ang = math.pi * (1 - u)
        off = WOOD + RAIL / 2 + (RAIL / 2) * math.copysign(abs(math.cos(ang)) ** 0.8, math.cos(ang))
        z = 0.07 + 0.25 * math.sin(ang) ** 0.62
        z -= 0.022 * math.exp(-((u - 0.27) / 0.014) ** 2)
        pad.append((off, z))
    pad += [(WOOD + RAIL + 0.015, -0.1), (WOOD + RAIL - 0.02, -0.5), (WOOD + RAIL - 0.2, -0.6)]
    ring('leather', a, b, pad, leather, steps=720)

    # Stitches either side of the seam
    verts, faces = [], []
    def pad_z(off):
        for (o1, z1), (o2, z2) in zip(pad, pad[1:]):
            if o1 <= off <= o2:
                return z1 + (z2 - z1) * (off - o1) / (o2 - o1 or 1)
    seam = pad[11][0]
    for off in (seam - 0.028, seam + 0.028):
        z = pad_z(off) + 0.004
        length = sum(math.dist(ellipse(a, b, off, 2 * math.pi * i / 2000), ellipse(a, b, off, 2 * math.pi * (i + 1) / 2000)) for i in range(2000))
        count, done, next_at = round(length / 0.075), 0, 0
        prev = ellipse(a, b, off, 0)
        for i in range(1, 8001):
            here = ellipse(a, b, off, 2 * math.pi * i / 8000)
            done += math.dist(prev, here)
            if done >= next_at and next_at < length - 0.03:
                next_at += length / count
                tx, ty = here[0] - prev[0], here[1] - prev[1]
                n = math.hypot(tx, ty)
                tx, ty = tx / n, ty / n
                base = len(verts)
                for l in (-0.024, -0.016, 0.016, 0.024):
                    q = 0.0085 if abs(l) < 0.02 else 0.003
                    for w, h in ((-q, 0), (-q * 0.7, q * 0.8), (q * 0.7, q * 0.8), (q, 0)):
                        verts.append((here[0] + tx * l - ty * w, here[1] + ty * l + tx * w, z + h))
                for r in range(3):
                    for c in range(3):
                        v = base + r * 4 + c
                        faces.append((v, v + 4, v + 5, v + 1))
            prev = here
    mesh('stitches', verts, faces, thread)

    shadow, *_ = material('floor')
    floor = mesh('floor', [(-60, -60, -1.1), (60, -60, -1.1), (60, 60, -1.1), (-60, 60, -1.1)], [(0, 1, 2, 3)], shadow)
    floor.is_shadow_catcher = True

    area((0, 0.5, 4.4), (0, 0, 0), 1.6, 235, (1, 0.93, 0.82), size_y=None)
    area((0, 7.5, 5.5), (0, 0, 0.2), a * 2.2, 300, (0.78, 0.86, 1), size_y=0.8)
    area((-a * 1.8, -3, 4.5), (0, 0, 0), 2, 130, (1, 0.8, 0.6))
    area((a * 1.8, -3, 4.5), (0, 0, 0), 2, 130, (1, 0.8, 0.6))

    distance = 22
    cam = camera((0, -distance * math.sin(TILT), distance * math.cos(TILT)), (0, 0, 0), 100)
    # Fit the frame: outer rail plus room for its shadow
    from bpy_extras.object_utils import world_to_camera_view as project
    def bounds(offset, z):
        bpy.context.view_layer.update()
        pts = [project(s, cam, Vector((*ellipse(a, b, offset, 2 * math.pi * i / 720), z))) for i in range(720)]
        return min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts), max(p.y for p in pts)
    x0, x1, *_ = bounds(WOOD + RAIL, 0.1)
    cam.data.lens *= 0.90 / (x1 - x0)
    _, _, y0, y1 = bounds(WOOD + RAIL, 0.1)
    s.render.resolution_y = round(s.render.resolution_y * (y1 - y0) / 0.86)
    x0, x1, y0, y1 = bounds(mid, 0.3)
    cam.data.shift_y = ((y0 + y1) / 2 - 0.5) * s.render.resolution_y / s.render.resolution_x - 0.012
    x0, x1, y0, y1 = bounds(mid, 0.3)
    meta = {'x': (x0 + x1) / 2, 'y': 1 - (y0 + y1) / 2, 'rx': (x1 - x0) / 2, 'ry': (y1 - y0) / 2,
            'aspect': s.render.resolution_x / s.render.resolution_y}
    json.dump(meta, open(f'{RAW}/table-{name}.json', 'w'))
    print(name, 'a', round(a, 2), meta)
    render(f'table-{name}')

    # Coverage of the parts that take the theme's colours
    s.cycles.samples, s.cycles.use_denoising = 32, False
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    def flat(value):
        m = bpy.data.materials.new('flat')
        m.use_nodes = True
        m.node_tree.nodes.clear()
        e, o = m.node_tree.nodes.new('ShaderNodeEmission'), m.node_tree.nodes.new('ShaderNodeOutputMaterial')
        e.inputs['Color'].default_value = (*value, 1)
        m.node_tree.links.new(e.outputs[0], o.inputs[0])
        return m
    colors = {cloth: (1, 0, 0), wood_ring: (0, 1, 0)}
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.data.materials[0] = flat(colors.get(o, (0, 0, 0)))
        elif o.type == 'LIGHT':
            o.hide_render = True
    s.cycles.max_bounces = 0
    floor.hide_render = True
    render(f'table-{name}-mask')


# ----------------------------------------------------------------------- chips

CHIPS = {
    '0.5': ('½', '#3f83c9', '#e9eef5'), '1': ('1', '#dcd9d0', '#3b5b93'), '5': ('5', '#b3161f', '#f1ebdd'),
    '25': ('25', '#0f7a3c', '#f1ebdd'), '100': ('100', '#17181c', '#e6dfcf'),
    '500': ('500', '#5a2a94', '#f0d98c'), '1000': ('1K', '#d9992b', '#5b1a1a')
}


def chip_face(label, path, body, spot):
    n = 1024
    im = Image.new('RGB', (n * 2, n * 2), body)
    d = ImageDraw.Draw(im)
    for i in range(6):
        d.pieslice((0, 0, 2 * n, 2 * n), i * 60 - 11, i * 60 + 11, fill=spot)
    q = lambda r, **k: d.ellipse((n - r * n, n - r * n, n + r * n, n + r * n), **k)
    q(0.80, fill=body)
    for i in range(48):  # dashes round the inlay
        t = 2 * math.pi * i / 48
        x, y = n + 0.725 * n * math.cos(t), n + 0.725 * n * math.sin(t)
        d.ellipse((x - 17, y - 17, x + 17, y + 17), fill=spot)
    q(0.64, fill='#f6f1e4')
    q(0.60, outline=body, width=22)
    font = ImageFont.truetype(f'{TMP}/bodoni.ttf', {1: 760, 2: 620, 3: 440}[len(label)])
    d.text((n, n), label, font=font, fill=body if label != '1' else spot, anchor='mm')
    im.resize((n, n), Image.LANCZOS).save(path)


def chip(value, z=0.0, spin=0.0, x=0.0, y=0.0):
    label, body, spot = CHIPS[value]
    path = f'{TMP}/chip-{value}.png'
    chip_face(label, path, body, spot)
    edge, tree, bsdf = material('edge', rough=0.42)
    face, ftree, fb = material('face', rough=0.4)
    tex = image_node(ftree, path, coords(ftree, kind='UV'))
    ftree.links.new(tex.outputs['Color'], fb.inputs['Base Color'])
    h = 0.20
    side = [(0.93, h), (0.98, h - 0.012), (1.0, h - 0.04), (1.0, 0.04), (0.98, 0.012), (0.93, 0)]
    o = lathe('chip', side, edge, 144)
    o.data.materials.append(material('spot', srgb(spot), rough=0.42)[0])
    bsdf.inputs['Base Color'].default_value = srgb(body)
    for p in o.data.polygons:
        t = math.degrees(math.atan2(p.center.y, p.center.x)) % 60
        if t < 11 or t > 49:
            p.material_index = 1
    top = lathe('face', [(0.93, h), (0.82, h), (0.80, h - 0.008), (0.66, h - 0.008), (0.64, h - 0.018), (0.0, h - 0.018)], face, 144)
    layer = top.data.uv_layers.new()
    for loop in top.data.loops:
        v = top.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (0.5 + v.x / 2, 0.5 + v.y / 2)
    for part in (o, top):
        part.location, part.rotation_euler = (x, y, z), (0, 0, spin)
    return o, top


def small_lights():
    area((-1.5, 2.5, 5), (0, 0, 0), 3, 190, (1, 0.95, 0.88))
    area((2.5, -3, 3), (0, 0, 0), 2, 60, (1, 0.9, 0.8))
    area((0, 6, 2.2), (0, 0, 0.1), 5, 90, (0.85, 0.92, 1), size_y=1)


def chips():
    # Same frame for every chip, so the client can stack them by a fixed offset.
    tilt = math.radians(48)
    for value in NAMES or CHIPS:
        reset(256, 208, 160)
        chip(value, spin=math.radians(12))
        small_lights()
        camera((0, -10 * math.sin(tilt), 0.1 + 10 * math.cos(tilt)), (0, 0, 0.1), ortho=2.06)
        render(f'chip-{value}')


def buttons():
    for name, label, body, ink in (('dealer', 'D', '#f4efe2', '#17130c'), ('sb', 'SB', '#2b5da8', '#f4efe2'), ('bb', 'BB', '#a5721a', '#fff6df')):
        path = f'{TMP}/button-{name}.png'
        im = Image.new('RGB', (1024, 1024), body)
        d = ImageDraw.Draw(im)
        d.ellipse((70, 70, 954, 954), outline=ink, width=26)
        d.text((512, 520), label, font=ImageFont.truetype(f'{TMP}/{"bodoni" if name == "dealer" else "barlow"}.ttf', 700 if name == 'dealer' else 560), fill=ink, anchor='mm')
        im.save(path)
        reset(192, 192, 160)
        side, *_ = material('side', srgb(body), rough=0.25, coat=0.8)
        lathe('puck', [(0.9, 0.2), (0.97, 0.18), (1.0, 0.13), (1.0, 0.05), (0.96, 0)], side)
        top, tree, bsdf = material('top', rough=0.3, coat=0.8)
        tex = image_node(tree, path, coords(tree, kind='UV'))
        tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        disc('top', 0.9, 0.2, top)
        small_lights()
        camera((0, -3, 10), (0, 0, 0.1), ortho=2.08)
        render(f'button-{name}')


def floor():
    """Dark carpet under the table, lit from the table lamp."""
    n, cell = 2048, 256
    im = Image.new('L', (n, n), 46)
    d = ImageDraw.Draw(im)
    for r in range(-1, n // cell + 1):
        for c in range(-1, n // cell + 1):
            cx, cy = c * cell + cell / 2, r * cell + cell / 2
            for q, w, v in ((122, 6, 92), (100, 3, 74)):
                d.line([(cx, cy - q), (cx + q, cy), (cx, cy + q), (cx - q, cy), (cx, cy - q)], fill=v, width=w)
            suit_shape(d, 'shcd'[(r + c) % 4], cx, cy, 34, 84)
            d.ellipse((c * cell - 9, r * cell - 9, c * cell + 9, r * cell + 9), fill=92)
    im.save(f'{TMP}/carpet.png')
    reset(1600, 1000, 96, transparent=False)
    carpet, tree, bsdf = material('carpet', rough=1)
    v = coords(tree, (0.28, 0.28, 0.28))
    tex = image_node(tree, f'{TMP}/carpet.png', v)
    tex.extension = 'REPEAT'
    tint = tree.nodes.new('ShaderNodeMix')
    tint.data_type, tint.blend_type = 'RGBA', 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1
    tint.inputs['B'].default_value = (0.62, 0.70, 1.0, 1)
    colors = [i for i in tint.inputs if i.type == 'RGBA']
    colors[1].default_value = (0.62, 0.70, 1.0, 1)
    tree.links.new(tex.outputs['Color'], colors[0])
    tree.links.new([o for o in tint.outputs if o.type == 'RGBA'][0], bsdf.inputs['Base Color'])
    pile = tree.nodes.new('ShaderNodeTexNoise')
    pile.inputs['Scale'].default_value = 60
    tree.links.new(coords(tree), pile.inputs['Vector'])
    bump(tree, bsdf, pile.outputs['Fac'], 0.7, 0.05)
    mesh('floor', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], carpet)
    area((0, 1, 9), (0, 0, 0), 5, 900, (1, 0.9, 0.78))
    camera((0, -22 * math.sin(TILT), 22 * math.cos(TILT)), (0, 0, 0), 60)
    render('floor')


# ------------------------------------------------------------------------ hero

def playing_card(name, location, rotation):
    w, h, r, t = 3.2, 4.48, 0.26, 0.03
    outline = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, 90), (r - w / 2, r - h / 2, 180), (w / 2 - r, r - h / 2, 270)):
        outline += [(cx + r * math.cos(math.radians(start + k * 9)), cy + r * math.sin(math.radians(start + k * 9))) for k in range(11)]
    face, tree, bsdf = material('card', rough=0.35, coat=0.25)
    tex = image_node(tree, f'{TMP}/card-{name}.png', coords(tree, kind='UV'))
    tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    paper, *_ = material('paper', (0.75, 0.72, 0.65, 1), rough=0.6)
    n = len(outline)
    front = mesh('front', [(x, y, t) for x, y in outline], [tuple(range(n))], face, smooth=False, uvs=[(0.5 + x / w, 0.5 + y / h) for x, y in outline])
    side = mesh('side', [(x, y, t) for x, y in outline] + [(x, y, 0) for x, y in outline],
                [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [tuple(range(2 * n - 1, n - 1, -1))], paper, smooth=False)
    for o in (front, side):
        o.location, o.rotation_euler = location, rotation


def hero():
    random.seed(4)
    s = reset(1920, 1200, 100, transparent=False)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.012
    cloth, tree, bsdf = material('cloth', srgb('#0b5327'), rough=0.95, sheen=0.08)
    weave = tree.nodes.new('ShaderNodeTexNoise')
    weave.inputs['Scale'].default_value = 38
    weave.inputs['Detail'].default_value = 8
    tree.links.new(coords(tree), weave.inputs['Vector'])
    bump(tree, bsdf, weave.outputs['Fac'], 0.5, 0.03)
    mesh('cloth', [(-60, -20, 0), (60, -20, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], cloth)

    def stack(value, count, x, y):
        for i in range(count):
            chip(value, z=i * 0.202, spin=random.random() * 6.28, x=x + random.uniform(-0.035, 0.035), y=y + random.uniform(-0.035, 0.035))
    stack('100', 17, 3.0, 2.5)
    stack('5', 21, 5.25, 2.9)
    stack('25', 12, 7.4, 2.2)
    stack('1000', 9, 8.3, 4.7)
    stack('500', 14, 6.2, 5.2)
    stack('1', 6, 0.7, 3.3)
    for value, x, y in (('5', 7.5, -1.1), ('100', 8.9, -0.3), ('25', 0.9, -1.5), ('1000', 6.2, -2.5)):
        chip(value, spin=random.random() * 6, x=x, y=y)
    a, b = chip('5', z=0, spin=1)
    for part in (a, b):  # one chip resting on another
        part.location, part.rotation_euler = (8.5, -1.35, 0.34), (0, math.radians(-14), 0.4)

    lean = math.radians(64)
    playing_card('As', (3.1, 0.75, 2.24), (lean, math.radians(-9), math.radians(4)))
    playing_card('Kh', (4.85, 0.3, 2.24), (lean, math.radians(8), math.radians(-5)))

    area((1, 5, 11), (4, 1, 0), 3, 2300, (1, 0.88, 0.7))
    area((-1, -9, 9), (4, 0, 1.5), 3, 1150, (1, 0.93, 0.85))
    area((14, 9, 5), (5, 2, 1), 3, 900, (1, 0.72, 0.42))
    lamp = bpy.data.materials.new('lamp')  # out-of-focus lights in the room
    lamp.use_nodes = True
    lamp.node_tree.nodes.clear()
    glow, end = lamp.node_tree.nodes.new('ShaderNodeEmission'), lamp.node_tree.nodes.new('ShaderNodeOutputMaterial')
    glow.inputs['Color'].default_value, glow.inputs['Strength'].default_value = (1, 0.62, 0.28, 1), 9
    lamp.node_tree.links.new(glow.outputs[0], end.inputs[0])
    for i in range(44):
        o = disc('lamp', random.uniform(0.15, 0.4), 0, lamp, 24)
        o.location = (random.uniform(-20, 40), 46, random.uniform(1.5, 14))
        o.rotation_euler = (math.radians(90), 0, 0)
    cam = camera((1.2, -13.5, 5.6), (0.9, 1.4, 2.35), 33)
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (Vector((3.6, -0.2, 2)) - cam.location).length
    cam.data.dof.aperture_fstop = 0.05
    render('hero')


def tube(name, points, radius, mat):
    """A round bar bent through `points`."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = '3D', radius, 8, 24
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for p, at in zip(spline.bezier_points, points):
        p.co, p.handle_left_type, p.handle_right_type = at, 'AUTO', 'AUTO'
    o = bpy.data.objects.new(name, curve)
    o.data.materials.append(mat)
    bpy.context.collection.objects.link(o)
    return o


def rounded(points, per=10):
    """Smooth a lathe profile with a Catmull-Rom curve."""
    pts = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(pts, pts[1:], pts[2:], pts[3:]):
        for i in range(per):
            t = i / per
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)
                             for p, q, r, s in zip(a, b, c, d)))
    return out + [points[-1]]


def trophies():
    metals = {'silver': ('#d3d6da', 0.16), 'gold': ('#e2ad48', 0.17), 'crown': ('#e8b54a', 0.13)}
    for name in NAMES or metals:
        s = reset(640, 800, 220)
        s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.16
        metal, *_ = material('metal', srgb(metals[name][0]), rough=metals[name][1], metal=1)
        satin, *_ = material('satin', srgb(metals[name][0]), rough=0.42, metal=1)
        stone, *_ = material('stone', srgb('#0b0a0a'), rough=0.16, coat=1)

        # Plinth with a metal band, then the cup
        lathe('plinth', [(0, 0), (1.18, 0), (1.22, 0.04), (1.22, 0.2), (1.1, 0.26), (1.04, 0.3), (1.0, 0.82), (1.02, 0.88), (0.96, 0.95), (0, 0.95)], stone)
        lathe('band', [(1.045, 0.42), (1.06, 0.44), (1.035, 0.7), (1.02, 0.72)], satin)
        foot = [(0.78, 0.95), (0.8, 1.0), (0.74, 1.06), (0.5, 1.12), (0.26, 1.24), (0.15, 1.42), (0.13, 1.62)]
        knop = [(0.13, 1.62), (0.27, 1.7), (0.31, 1.78), (0.27, 1.86), (0.14, 1.94)]
        bowl = [(0.14, 1.94), (0.2, 2.0), (0.52, 2.12), (0.84, 2.42), (0.98, 2.86), (1.0, 3.3), (1.04, 3.62), (1.14, 3.8)]
        lathe('cup', rounded(foot) + rounded(knop) + rounded(bowl) + [(1.17, 3.83), (1.15, 3.86), (1.09, 3.85)]
              + rounded([(1.06, 3.8), (0.97, 3.6), (0.93, 3.3), (0.9, 2.86), (0.76, 2.46), (0.45, 2.2), (0, 2.14)]), metal, 192)
        lathe('girdle', [(0.985, 2.98), (1.03, 3.0), (1.035, 3.05), (1.0, 3.08)], satin)
        for side in (1, -1):
            tube('handle', [(side * x, 0, z) for x, z in ((1.02, 3.52), (1.36, 3.66), (1.62, 3.36), (1.5, 2.9), (1.14, 2.56), (0.8, 2.42))], 0.062, metal)

        if name == 'crown':  # a lid with a crown on it
            lathe('lid', rounded([(1.12, 3.84), (1.08, 3.92), (0.86, 4.06), (0.5, 4.18), (0.32, 4.26), (0.3, 4.32)]) + [(0, 4.32)], metal, 192)
            lathe('circlet', [(0.42, 4.3), (0.47, 4.32), (0.48, 4.44), (0.45, 4.46), (0.42, 4.44)], satin)
            ruby, *_ = material('ruby', srgb('#a30d22'), rough=0.08, coat=1)
            for i in range(8):
                t = 2 * math.pi * (i + 0.5) / 8
                out = lambda r, z, dt=0: (r * math.cos(t + dt), r * math.sin(t + dt), z)
                w = 0.34
                mesh('point', [out(0.46, 4.43, -w), out(0.46, 4.43, w), out(0.58, 4.86), out(0.43, 4.43, -w), out(0.43, 4.43, w), out(0.55, 4.86)],
                     [(0, 1, 2), (4, 3, 5), (0, 2, 5, 3), (1, 4, 5, 2)], metal, smooth=False)
                for r, z, size, mat in ((0.575, 4.9, 0.062, metal), (0.475, 4.38, 0.045, ruby)):
                    bpy.ops.mesh.primitive_uv_sphere_add(radius=size, location=out(r, z), segments=32, ring_count=16)
                    bpy.ops.object.shade_smooth()
                    bpy.context.object.data.materials.append(mat)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.33, location=(0, 0, 4.42), segments=48, ring_count=24)
            bpy.ops.object.shade_smooth()
            velvet, *_ = material('velvet', srgb('#5d0a18'), rough=0.9, sheen=0.5)
            bpy.context.object.data.materials.append(velvet)

        # Strip lights either side draw the edges; a dark room does the rest
        middle = (0, 0, 2.4)
        area((-4.5, -3.2, 3.6), middle, 2.6, 620, (1, 0.93, 0.82), size_y=6)
        area((4.8, -2.4, 3.2), middle, 1.2, 330, (1, 0.86, 0.68), size_y=6)
        area((1.2, -9, 1.2), middle, 5, 170, (1, 0.95, 0.88), size_y=1.6)
        area((-0.6, -5.5, 7.5), middle, 2.2, 260, (1, 0.96, 0.9))
        area((0.5, 5, 5.5), middle, 3, 420, (1, 0.82, 0.6))
        top = 5.05 if name == 'crown' else 3.95
        camera((0, -13, 4.6), (0, 0, top / 2 - 0.02), ortho=max(top * 1.06, 4.4))
        render(f'trophy-{name}')


TABLES = {'square': 1.4, 'wide': 1.9, 'long': 2.5}

if WHAT == 'table':
    for key in NAMES or TABLES:
        table(key, TABLES[key])
elif WHAT == 'chips':
    chips()
elif WHAT == 'buttons':
    buttons()
elif WHAT == 'hero':
    hero()
elif WHAT == 'trophies':
    trophies()
elif WHAT == 'floor':
    floor()
