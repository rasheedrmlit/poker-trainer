// Turns a level grid into land, sky and distance for each chapter. The seven middle chapters are dressed in places.js.
import * as THREE from 'three';
import { buildDen, denSpace } from './dens.js';
import { T } from './sim.js';
import { sph, dome, box, cap, cone, cyl, tor, ico, merge, mesh, joint, rng, halo, clay, shiny, glow, addRim, cel } from './kit.js';
import { makeBook } from './props.js';
import { decorate } from './places.js';
const PI = Math.PI;

// dust: colour, drift up/down, additive glow, size. cap/grass/tuft: colours of the walkable edge; no grass means cut stone.
export const THEMES = {
  woods: { mood: { sun: [1.04, 1.0, 0.95], shade: [0.6, 0.58, 0.82], rim: [1, 0.95, 0.82] }, sky: ['#1667d9', '#58b4f5', '#d9f3ff'], fog: 0xb4dcf4, near: 26, far: 105, sun: 0xfff0d0, sunI: 2.9, hemi: [0xbfe0ff, 0x6a8a48, 1.0], sea: [0x1f8fc4, 0x7fe0ea], seaY: -0.9, dust: [0xfff4c0, -0.5, 0, 1], cap: 0x5cb83a, grass: ['#4aa83a', '#6cc83f', '#97e052', '#58b83c'], tuft: 0x6fce48, spring: 0xe8403a, brick: [0xe8804e, 0xd96c3c, 0xa84a28] },
  marsh: { mood: { sun: [1.06, 0.96, 0.9], shade: [0.52, 0.5, 0.78], rim: [1, 0.78, 0.6] }, sky: ['#2a2a78', '#b06aa8', '#ffc49a'], fog: 0xb088a8, near: 24, far: 92, sun: 0xffd8b0, sunI: 2.6, hemi: [0xe0b8e0, 0x3f7a68, 1.25], sea: [0x1c4f66, 0x5f8a98], seaY: -0.9, dust: [0xfff07a, 0.18, 1, 0.55], cap: 0x4c9a4e, grass: ['#2f7f52', '#4c9a4e', '#86b84e', '#3a8a58'], tuft: 0x7ab850, spring: 0xff7a3a, brick: [0x9a7a5a, 0x86684c, 0x5a4436] },
  caves: { mood: { sun: [0.92, 0.96, 1.05], shade: [0.45, 0.48, 0.82], rim: [0.55, 0.95, 1] }, sky: ['#0a0c2c', '#1c2463', '#2f6f93'], fog: 0x1d2c66, near: 20, far: 72, sun: 0xe6e4ff, sunI: 2.7, hemi: [0xa6b4ff, 0x3a7a8c, 1.6], sea: [0x0a4f7a, 0x35f0d8], seaY: -0.9, dust: [0x7ffff0, 0.25, 1, 0.45], cap: 0x3d8fae, grass: ['#2a7a9c', '#3d8fae', '#6fe0d0', '#3a9ab0'], tuft: 0x5fe0d0, spring: 0x26c9c0, brick: [0x6a78c8, 0x5463b4, 0x3a4588] },
  sky: { mood: { sun: [1.04, 1.0, 0.98], shade: [0.66, 0.62, 0.9], rim: [1, 0.9, 0.95] }, sky: ['#2f7fe0', '#8fc4ff', '#ffe4e6'], fog: 0xd4def8, near: 28, far: 110, sun: 0xfff0dc, sunI: 2.8, hemi: [0xdce8ff, 0xc8b8e0, 1.15], sea: null, seaY: -9, dust: [0xffc4d8, -0.4, 0, 0.9], cap: 0x5fc89a, grass: ['#46b890', '#6cd8a4', '#b4f0b4', '#52c49a'], tuft: 0x7ae0a8, spring: 0xff6fa8, brick: [0xf0d8c8, 0xe0c0b8, 0xb890a0] },
  canyon: { mood: { sun: [1.07, 0.97, 0.88], shade: [0.62, 0.46, 0.68], rim: [1, 0.8, 0.55] }, sky: ['#2f86c8', '#8fd0e0', '#ffe8c0'], fog: 0xf0c8a8, near: 26, far: 100, sun: 0xffe0b0, sunI: 3, hemi: [0xffe0c0, 0xb0583a, 1.05], sea: [0x1f9a9c, 0x9ff0d8], seaY: -0.9, dust: [0xffd8a0, -0.15, 0, 0.6], cap: 0xe4bc88, grass: ['#b8a850', '#d8c868', '#98a050', '#c8b858'], tuft: 0xc8b858, spring: 0xd84a9a, brick: [0xc87848, 0xb4643a, 0x7a3c28] },
  snow: { mood: { sun: [0.98, 1.0, 1.06], shade: [0.5, 0.56, 0.88], rim: [0.75, 0.95, 1] }, sky: ['#0c1548', '#2f5a9c', '#a8dcec'], fog: 0x8cb8dc, near: 24, far: 96, sun: 0xf0f4ff, sunI: 2.5, hemi: [0xc0d8ff, 0x7a98d0, 1.25], sea: [0x1f5a94, 0xbff4ff], seaY: -0.9, dust: [0xffffff, -1.5, 0, 0.6], cap: 0xf0f8ff, grass: ['#ffffff', '#e4f2ff', '#d0e8fc', '#f4fbff'], tuft: 0xbfe0f4, spring: 0x3a8af0, brick: [0x9ac8e8, 0x82b4dc, 0x5a86b8] },
  ruins: { mood: { sun: [1.07, 1.0, 0.88], shade: [0.68, 0.54, 0.66], rim: [1, 0.92, 0.65] }, sky: ['#1f8fc0', '#7fd4d0', '#fff0bc'], fog: 0xf4d8a0, near: 26, far: 104, sun: 0xfff0c0, sunI: 3, hemi: [0xfff0d0, 0xc89850, 1.05], sea: [0xc48a40, 0xf0c878], seaY: -3.4, dust: [0xffe8b0, -0.1, 0, 0.5], cap: 0xf0c878, lumps: [0xf8dc9c, 0xe0b46c], spring: 0x2ab0a8, brick: [0xe8c078, 0xd8a85c, 0x9a7038] },
  crypt: { mood: { sun: [0.9, 1.02, 1.0], shade: [0.42, 0.48, 0.78], rim: [0.6, 1, 0.85] }, sky: ['#070c24', '#16305a', '#3f8a8c'], fog: 0x1f3f58, near: 20, far: 78, sun: 0xd8f0ff, sunI: 2.5, hemi: [0x9ac0f0, 0x3a6a70, 1.5], sea: [0x0f3a48, 0x2a9a88], seaY: -0.9, dust: [0x8affd0, 0.35, 1, 0.45], cap: 0x5a7a80, grass: ['#2f5a5c', '#47787a', '#6fa89a', '#3a686a'], tuft: 0x6aa898, spring: 0x7a4ad8, brick: [0x74869c, 0x62748c, 0x3e4c64] },
  forge: { mood: { sun: [1.06, 0.96, 0.9], shade: [0.5, 0.42, 0.66], rim: [1, 0.6, 0.3] }, sky: ['#160c1c', '#4a1c2c', '#c0481c'], fog: 0x5a2830, near: 22, far: 80, sun: 0xffd8b0, sunI: 2.6, hemi: [0xd0b8d8, 0xc0502a, 1.5], sea: [0xc42a06, 0xffc23a], seaY: 0.72, hot: 1, dust: [0xff9a30, 1.4, 1, 0.5], cap: 0x7a8098, lumps: [0xd07840, 0x8a92ac], spring: 0x38b0e8, brick: [0x8a7088, 0x765c78, 0x443448] },
  keep: { mood: { sun: [1.05, 0.95, 0.88], shade: [0.6, 0.42, 0.64], rim: [1, 0.66, 0.4] }, sky: ['#1e0f45', '#a3325f', '#ffa04a'], fog: 0x8c3a58, near: 24, far: 92, sun: 0xffc898, sunI: 2.8, hemi: [0xecb0d0, 0xb05a34, 1.45], sea: [0xc42a06, 0xffc23a], seaY: 0.72, hot: 1, dust: [0xffa040, 1.1, 1, 0.45], cap: 0x9a7690, lumps: [0xc9a2b8, 0xa98098], spring: 0xb04ad0, brick: [0xa8768a, 0x926078, 0x5a3a50] },
};

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size, rng(5));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const wrapAt = (g, s, x, y, f) => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
// packed earth with embedded stones: [ground, 4 blotches, stone edge, stone, stone light]
const cliff = ([a, bs, e, m, l], stones = 30) => canvasTex(512, (g, s, r) => {
  g.fillStyle = a; g.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { const w = 30 + r() * 90, h = 8 + r() * 18; wrapAt(g, s, r() * s, r() * s, () => { g.fillStyle = bs[i % 4]; g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); g.fill(); }); }
  for (let i = 0; i < stones; i++) { const w = 16 + r() * 34, p = [...Array(7)].map((_, k) => [Math.cos(k / 7 * 6.28) * w * (0.8 + r() * 0.35), Math.sin(k / 7 * 6.28) * w * (0.55 + r() * 0.25)]); wrapAt(g, s, r() * s, r() * s, () => { const path = (dy, k) => { g.beginPath(); p.forEach(([x, y], q) => g[q ? 'lineTo' : 'moveTo'](x * k, y * k + dy)); g.closePath(); }; path(4, 1.08); g.fillStyle = e; g.fill(); path(0, 1); g.fillStyle = m; g.fill(); path(-w * 0.13, 0.74); g.fillStyle = l; g.fill(); }); }
});
// cut blocks: [mortar, 5 stones, highlight, shadow], bw x bh pixels, optional mark drawn on some blocks
const blocks = ([m, cs, hi, lo], bw, bh, mark) => canvasTex(512, (g, s, r) => {
  g.fillStyle = m; g.fillRect(0, 0, s, s); for (let j = 0; j < s / bh; j++) { const first = r(); for (let i = -1; i < s / bw; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh, v = (i === -1 || i === s / bw - 1) && j % 2 ? first * 5 | 0 : r() * 5 | 0; g.fillStyle = cs[v]; g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 8); g.fill(); g.fillStyle = hi; g.fillRect(x + 9, y + 5, bw - 18, 5); g.fillStyle = lo; g.fillRect(x + 9, y + bh - 11, bw - 18, 6); if (mark && v === 2 && i >= 0 && i < s / bw - 1) { g.save(); g.translate(x + bw / 2, y + bh / 2); mark(g, r); g.restore(); } } }
});
const TEX = {
  // painted cliff: packed earth with embedded stone
  woods: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#8a5a3c'; g.fillRect(0, 0, s, s); const tile = (x, y, f) => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
    for (let i = 0; i < 70; i++) { const w = 30 + r() * 90, h = 8 + r() * 18, c = ['#7a4c32', '#996848', '#83543a', '#a37250'][i % 4]; tile(r() * s, r() * s, () => { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); g.fill(); }); }
    for (let i = 0; i < 30; i++) { const w = 16 + r() * 34, p = [...Array(7)].map((_, k) => [Math.cos(k / 7 * 6.28) * w * (0.8 + r() * 0.35), Math.sin(k / 7 * 6.28) * w * (0.55 + r() * 0.25)]); tile(r() * s, r() * s, () => { const path = (dy, k) => { g.beginPath(); p.forEach(([x, y], q) => g[q ? 'lineTo' : 'moveTo'](x * k, y * k + dy)); g.closePath(); }; path(4, 1.08); g.fillStyle = '#4a2c26'; g.fill(); path(0, 1); g.fillStyle = '#8f8a94'; g.fill(); path(-w * 0.13, 0.74); g.fillStyle = '#b9b5bb'; g.fill(); }); }
    g.strokeStyle = 'rgba(60,32,28,.55)'; g.lineWidth = 3; for (let i = 0; i < 22; i++) { const l = 14 + r() * 30; tile(r() * s, r() * s, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.3, l * 0.5, l * 0.1, l); g.stroke(); }); }
  }),
  caves: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#4a4f94'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 95; i++) { const x = r() * s, y = r() * s, w = 34 + r() * 72; for (const [ox, oy] of [[0, 0], [-s, 0], [s, 0], [0, s], [0, -s]]) { g.fillStyle = ['#565ca8', '#434787', '#6169b6', '#3b3f7a'][i % 4]; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + w, y + oy + w * 0.2); g.lineTo(x + ox + w * 0.8, y + oy + w * 0.7); g.lineTo(x + ox + w * 0.12, y + oy + w * 0.62); g.fill(); } }
    for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(120,255,240,.55)'; g.beginPath(); g.arc(r() * s, r() * s, 1.5 + r() * 3, 0, 7); g.fill(); }
  }),
  marsh: () => cliff(['#4a4438', ['#3c3a34', '#5a5240', '#44503c', '#66583f'], '#26302c', '#5f7a62', '#86a078'], 24),
  sky: () => cliff(['#a8a4cc', ['#9894c0', '#b8b4d8', '#8f98c8', '#c4bce0'], '#7a78a8', '#dcdcf0', '#ffffff'], 34),
  snow: () => cliff(['#6a86b4', ['#5c78a8', '#7a98c4', '#6488b8', '#8aaad0'], '#3c5688', '#a8d4ec', '#e0f8ff'], 28),
  crypt: () => blocks(['#1e2a3c', ['#46586e', '#3e5066', '#50647a', '#3a4a60', '#485c70'], 'rgba(200,255,240,.12)', 'rgba(0,8,20,.3)'], 128, 64, (g) => { g.strokeStyle = 'rgba(12,22,36,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, -18); g.lineTo(-6, -4); g.lineTo(-12, 8); g.lineTo(6, 20); g.stroke(); g.fillStyle = 'rgba(90,170,130,.35)'; g.beginPath(); g.ellipse(30, 16, 22, 7, 0, 0, 7); g.fill(); }),
  ruins: () => blocks(['#a87840', ['#e8bc74', '#deb068', '#f0c884', '#d8a45c', '#e4b870'], 'rgba(255,250,220,.35)', 'rgba(120,70,20,.22)'], 128, 64, (g, r) => { g.strokeStyle = '#a8743c'; g.lineWidth = 4; g.beginPath(); const k = r(); if (k < 0.33) { g.arc(-20, 0, 9, 0, 7); g.moveTo(4, 10); g.lineTo(14, -12); g.lineTo(24, 10); g.closePath(); } else if (k < 0.66) { for (let i = 0; i < 3; i++) { g.moveTo(-26, -9 + i * 9); g.lineTo(-18, -13 + i * 9); g.lineTo(-10, -9 + i * 9); g.lineTo(-2, -13 + i * 9); g.lineTo(6, -9 + i * 9); } g.moveTo(20, -14); g.lineTo(20, 14); } else { g.ellipse(0, 0, 22, 9, 0, 0, 7); g.moveTo(5, 0); g.arc(0, 0, 5, 0, 7); g.moveTo(4, 9); g.lineTo(10, 18); } g.stroke(); }),
  canyon: () => canvasTex(512, (g, s, r) => { // bands of coloured rock
    const cs = ['#b8664c', '#d08a60', '#a85a4c', '#e0a878', '#98504c', '#c4785a']; let y = 0, i = 0; while (y < s) { const h = Math.min(s - y, 24 + r() * 46), c = cs[i++ % 6], a = 3 + r() * 5, p = r() * 6; for (const oy of [0, -s, s]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y + oy + h + 12); for (let x = 0; x <= s; x += 8) g.lineTo(x, y + oy + Math.sin(x / s * 12.566 + p) * a + Math.sin(x / s * 37.7 + p) * 2); g.lineTo(s, y + oy + h + 12); g.fill(); } y += h; }
    g.strokeStyle = 'rgba(90,24,30,.5)'; g.lineWidth = 4; for (let k = 0; k < 16; k++) { const l = 20 + r() * 50; wrapAt(g, s, r() * s, r() * s, () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, l * 0.4); g.lineTo(4, l * 0.55); g.lineTo(-2, l); g.stroke(); }); } g.fillStyle = 'rgba(255,220,160,.3)'; for (let k = 0; k < 26; k++) { const w = 14 + r() * 40; wrapAt(g, s, r() * s, r() * s, () => g.fillRect(-w, 0, w * 2, 3)); }
  }),
  forge: () => canvasTex(512, (g, s, r) => { // riveted plates
    g.fillStyle = '#23222e'; g.fillRect(0, 0, s, s); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 128; g.fillStyle = ['#565c74', '#4c5268', '#606680', '#6a5058'][(r() * 4) | 0]; g.beginPath(); g.roundRect(x + 3, y + 3, 122, 122, 10); g.fill(); g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(x + 14, y + 122); g.lineTo(x + 70, y + 6); g.lineTo(x + 96, y + 6); g.lineTo(x + 40, y + 122); g.fill(); if (r() > 0.6) { g.fillStyle = '#1a1820'; for (let k = 0; k < 4; k++) { g.beginPath(); g.roundRect(x + 32, y + 36 + k * 16, 64, 8, 4); g.fill(); } g.fillStyle = '#ff7a28'; for (let k = 0; k < 4; k++) g.fillRect(x + 36, y + 40 + k * 16, 56, 3); } for (const [a, b] of [[16, 16], [112, 16], [16, 112], [112, 112]]) { g.fillStyle = '#23222e'; g.beginPath(); g.arc(x + a, y + b + 2, 7, 0, 7); g.fill(); g.fillStyle = '#d88a50'; g.beginPath(); g.arc(x + a, y + b, 6, 0, 7); g.fill(); g.fillStyle = '#ffc890'; g.beginPath(); g.arc(x + a - 2, y + b - 2, 2, 0, 7); g.fill(); } }
  }),
  keep: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#4e3350'; g.fillRect(0, 0, s, s); const h = 64;
    for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * 128 + (j % 2) * 64, v = (r() * 5) | 0; for (const o of i < 0 ? [0, s + 128 * 0] : [0]) { g.fillStyle = ['#86607f', '#7a5574', '#926b88', '#75506e', '#8b6480'][v]; g.beginPath(); g.roundRect(x + 4 + o, j * h + 4, 120, 56, 9); g.fill(); g.fillStyle = 'rgba(255,220,220,.16)'; g.fillRect(x + 10 + o, j * h + 6, 108, 5); g.fillStyle = 'rgba(30,8,35,.25)'; g.fillRect(x + 10 + o, j * h + 52, 108, 6); } }
  }),
};
const texCache = {};
function landMat(theme) {
  if (!texCache[theme]) { const t = TEX[theme](); texCache[theme] = cel({ map: t }, 0.12); }
  return texCache[theme];
}
// Box whose texture is laid out in world units, so neighbouring pieces match.
function slab(x0, x1, y0, y1, z0, z1, mat, r = 0.05) {
  const g = box(x1 - x0, y1 - y0, z1 - z0, r, 2); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, k = 0.25;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) * k, p.getY(i) * k); else if (ax >= ay) uv.setXY(i, p.getZ(i) * k, p.getY(i) * k); else uv.setXY(i, p.getX(i) * k, p.getZ(i) * k); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

const paint = {};
function painted(key, w, h, draw, repeat) { if (!paint[key]) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(key.length * 97 + 3)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = THREE.RepeatWrapping; paint[key] = t; } return paint[key]; }
// Spray of leaves used on every tree and bush.
const leafTex = () => painted('leaf', 256, 256, (g, w, h, r) => { for (let i = 0; i < 80; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 96, l = 17 + r() * 14, v = 170 + (i / 80) * 85 | 0; g.save(); g.translate(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); g.rotate(a + (r() - 0.5) * 1.6); g.fillStyle = `rgb(${v},${v},${v * 0.94 | 0})`; g.beginPath(); g.moveTo(-l * 0.7, 0); g.quadraticCurveTo(0, -l * 0.52, l, 0); g.quadraticCurveTo(0, l * 0.52, -l * 0.7, 0); g.fill(); g.restore(); } });
export const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...o });
const leafMats = {};
export function leafMat(key, emissive = 0) { if (!leafMats[key]) { const m = cel({ map: leafTex(), alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide, emissive }, 0), f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; leafMats[key] = m; } return leafMats[key]; }
// Leaf cards arranged over soft masses; lighting treats each mass as one rounded form.
export function crown(blobs, n, size, [lo, mid, hi], seed = 3) {
  const r = rng(seed), P = [], N = [], U = [], C = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), cl = [lo, mid, hi].map((c) => new THREE.Color(c)), k = new THREE.Color(), ys = blobs.flatMap((q) => [q[1] - q[3], q[1] + q[3]]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (const [bx, by, bz, R] of blobs) for (let i = 0; i < n; i++) { const u = r() * 2 - 1, th = r() * 6.283, s = Math.sqrt(1 - u * u); d.set(s * Math.cos(th), u, s * Math.sin(th)); const q = R * (0.72 + r() * 0.3), x = bx + d.x * q, y = by + d.y * q * 0.86, z = bz + d.z * q; a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); a.addScaledVector(d, -a.dot(d) * 0.75).normalize(); b.crossVectors(d, a).normalize(); const o = P.length / 3, w = size * (0.75 + r() * 0.5), t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0) * 0.8 + d.y * 0.2 + (r() - 0.5) * 0.2)); if (t < 0.5) k.lerpColors(cl[0], cl[1], t * 2); else k.lerpColors(cl[1], cl[2], t * 2 - 1); for (const [p, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + (a.x * p + b.x * v) * w, y + (a.y * p + b.y * v) * w, z + (a.z * p + b.z * v) * w); N.push(d.x, d.y * 0.9 + 0.12, d.z); U.push(p / 2 + 0.5, v / 2 + 0.5); C.push(k.r, k.g, k.b); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export const LEAVES = { sun: [0x2f8a58, 0x5cbc4c, 0xc0ea62], deep: [0x2c7d68, 0x43a463, 0x93d86a], bloom: [0xd8608f, 0xff9cc0, 0xffe0ea], teal: [0x123a6a, 0x1f86a0, 0x7af5dc] };
export const cloudTex = (i) => painted('cloud' + 'x'.repeat(i), 1024, 512, (g, w, h, r) => { const bl = []; for (let k = 0; k < 90; k++) { const x = (r() + r() + r()) / 3, e = 1 - Math.abs(x - 0.5) * 2, R = (26 + r() * 74) * (0.35 + e); bl.push([x * w * 0.94 + 30, 400 - r() * e * 270, R]); } bl.sort((p, q) => p[1] - q[1]); for (const [dx, dy, k, c] of [[0, 0, 1, '#b7cdf0'], [0, -7, 0.95, '#dfeafb'], [-7, -18, 0.84, '#ffffff']]) { g.fillStyle = c; for (const [x, y, R] of bl) { g.beginPath(); g.arc(x + dx * R / 60, y + dy * R / 60, R * k, 0, 7); g.fill(); } } g.globalCompositeOperation = 'destination-out'; const q = g.createLinearGradient(0, 385, 0, 500); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = q; g.fillRect(0, 380, w, 140); });
const PEAKS = [[230, 170, '#86b4e4', '#6c9cd4', 1], [340, 110, '#6fa9cf', '#5a93bf', 0], [430, 60, '#63a9a8', '#4f9599', 0]];
export const rangeTex = (key, layers) => painted('range' + key, 2048, 512, (g, w, h, r) => { for (const [base, amp, c, sh, snow] of layers) { const n = 26, y = [...Array(n + 1)].map((_, i) => base - (i % 2 ? r() * amp : -r() * amp * 0.3)); y[n] = y[0]; const X = (i) => i / n * w; g.fillStyle = c; g.beginPath(); g.moveTo(0, h); y.forEach((v, i) => g.lineTo(X(i), v)); g.lineTo(w, h); g.fill(); for (let i = 1; i < n; i += 2) { g.fillStyle = sh; g.beginPath(); g.moveTo(X(i), y[i]); g.lineTo(X(i) + 14, y[i] + 60); g.lineTo(X(i) - 8, y[i] + 120); g.lineTo(X(i) + 26, h); g.lineTo(X(i + 1) + 20, h); g.lineTo(X(i + 1), y[i + 1]); g.fill(); if (snow) { const k = 0.42; g.fillStyle = '#f2f9ff'; g.beginPath(); g.moveTo(X(i), y[i]); g.lineTo(X(i) + (X(i + 1) - X(i)) * k, y[i] + (y[i + 1] - y[i]) * k); g.lineTo(X(i) + 14, y[i] + (y[i + 1] - y[i]) * k * 0.7); g.lineTo(X(i) - 6, y[i] + (y[i + 1] - y[i]) * k * 1.1); g.lineTo(X(i) + (X(i - 1) - X(i)) * k, y[i] + (y[i - 1] - y[i]) * k); g.fill(); } } } });
const fringeTex = (key, cols, hang = true) => painted('fringe' + key + (hang ? '' : '-up'), 1024, 256, (g, w, h, r) => { for (let L = 0; L < 3; L++) for (let i = 0; i < 95; i++) { const x = r() * w, up = L === 2 && hang ? 0 : 1, y = 108, l = up ? 26 + r() * 56 : 40 + r() * 92, b = 6 + r() * 7, s = (r() - 0.5) * 34; for (const o of [-w, 0, w]) { g.fillStyle = cols[(i + L) % cols.length]; g.beginPath(); g.moveTo(x + o - b, y); g.quadraticCurveTo(x + o - b * 0.6, y - (up ? l * 0.6 : -l * 0.6), x + o + s, y + (up ? -l : l)); g.quadraticCurveTo(x + o + b, y - (up ? l * 0.45 : -l * 0.5), x + o + b, y); g.fill(); } } if (hang) for (let i = 0; i < 70; i++) { const x = i / 70 * w; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(x, 108, 13, 9 + r() * 9, 0, 0, 7); g.fill(); } }, true);
// Breaks up a smooth primitive into weathered rock with flat facets.
export function rocky(geo, k, seed = 1) { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, h = (x, y, z) => { const s = Math.sin(Math.round(x * 500) * 0.127 + Math.round(y * 500) * 0.311 + Math.round(z * 500) * 0.173 + seed) * 43758.5; return s - Math.floor(s) - 0.5; }; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (1 + h(x, y, z) * k), y + h(z, x, y) * k * 0.25, z * (1 + h(y, z, x) * k)); } g.computeVertexNormals(); return g; }

const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
// Scatter one sculpted shape many times; split along x so off-screen stretches are skipped.
export function scatter(group, parts, spots, { mat = clay, shadow = false } = {}) {
  if (!spots.length) return; const geo = parts.isBufferGeometry ? parts : merge(parts), chunks = new Map();
  for (const s of spots) { const k = Math.floor(s[0] / 36); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(s); }
  for (const list of chunks.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = shadow;
    list.forEach(([x, y, z, ry = 0, sc = 1, tint, rz = 0], i) => { const a = Array.isArray(sc) ? sc : [sc, sc, sc]; im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz)), S.set(...a))); if (tint !== undefined) im.setColorAt(i, new THREE.Color(tint)); });
    group.add(im);
  }
}

export const bough = (x, y, z, a, l, r) => [cyl(r * 0.45, r, l, 9), 0x6b4433, [x, y, z], [0, 0, a]];
export const trunkA = [[cyl(0.13, 0.27, 2.7, 11), 0x6b4433, [0, 1.3, 0]], bough(0.42, 2.75, 0.05, -0.75, 1.3, 0.12), bough(-0.4, 2.65, 0, 0.7, 1.2, 0.12), bough(0.05, 3.0, 0, 0.1, 1.2, 0.13), ...[0, 1, 2, 3].map((i) => [cone(0.14, 0.7, 6), 0x5a3729, [Math.cos(i * 1.6) * 0.22, 0.14, Math.sin(i * 1.6) * 0.22], [Math.sin(i * 1.6) * 0.7, 0, -Math.cos(i * 1.6) * 0.7]])];
export const trunkB = [[cyl(0.13, 0.27, 3.6, 9), 0x6b4433, [0, 0.85, 0]], ...trunkA.slice(1, 4)];
const crownA = [[0, 4.3, 0, 1.15], [1.05, 3.6, 0.1, 0.85], [-1.05, 3.55, 0.05, 0.85], [0.35, 3.5, 0.65, 0.8], [-0.35, 5.0, -0.1, 0.75]], bushA = [[0, 0.36, 0, 0.42], [0.45, 0.26, 0.05, 0.32], [-0.45, 0.25, 0.05, 0.32]];
const flower = (c) => [[cyl(0.018, 0.018, 0.34, 5), 0x3f9a3f, [0, 0.17, 0]], ...[0, 1, 2, 3, 4].map((i) => [sph(0.065, 7, 5), c, [Math.sin(i * 1.257) * 0.085, 0.37 + Math.cos(i * 1.257) * 0.085, 0], [0, 0, 0], [1, 1, 0.5]]), [sph(0.05, 7, 5), 0xffd23a, [0, 0.37, 0.035]]];
const tuft = (c) => [-0.32, -0.1, 0.12, 0.34].map((a, i) => [cone(0.035, 0.3 + (i % 2) * 0.1, 4), c, [a * 0.32, 0.14, (i % 2) * 0.05], [0, 0, -a]]);
export const shroom = (c) => [[cyl(0.05, 0.075, 0.22, 8), 0xffefd2, [0, 0.11, 0]], [dome(0.19, PI * 0.5), c, [0, 0.19, 0], [0, 0, 0], [1, 0.8, 1]], [sph(0.035, 6, 5), 0xffffff, [0.06, 0.31, 0.1]], [sph(0.03, 6, 5), 0xffffff, [-0.09, 0.27, 0.11]]];
const crystal = (a, b) => [[0, 1.5, 0, 0, 0.3], [0.38, 0.95, 0.1, -0.45, 0.2], [-0.36, 1.05, 0.05, 0.4, 0.22], [0.1, 0.65, 0.3, -0.15, 0.17]].flatMap(([x, h, z, rz, r], i) => [[cyl(r, r * 0.8, h, 6), i % 2 ? b : a, [x, h / 2, z], [0, 0.3, rz]], [cone(r, r * 1.5, 6), b, [x - Math.sin(rz) * (h / 2 + r * 0.72), h / 2 + Math.cos(rz) * (h / 2 + r * 0.72), z], [0, 0.3, rz]]]);
export const tower = [[cyl(1.5, 1.75, 11, 16), 0x5b3a66, [0, 5.5, 0]], [cyl(1.95, 1.6, 0.9, 16), 0x6c4676, [0, 11.2, 0]], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [box(0.6, 0.7, 0.5, 0.06, 1), 0x6c4676, [Math.sin(i * PI / 4) * 1.7, 11.9, Math.cos(i * PI / 4) * 1.7], [0, i * PI / 4, 0]]), [cone(1.75, 4, 16), 0x8e2448, [0, 13.8, 0]], [cyl(0.05, 0.05, 1.4, 6), 0x3a2340, [0, 16.3, 0]], [box(0.9, 0.5, 0.04, 0.02, 1), 0xffb43a, [0.48, 16.65, 0]]];
const towerWin = [[box(0.42, 0.95, 0.1, 0.05, 1), 0xffc45a, [0, 8.6, 1.6]], [box(0.36, 0.8, 0.1, 0.05, 1), 0xffa53a, [0.65, 5.9, 1.52]], [box(0.36, 0.8, 0.1, 0.05, 1), 0xffb44a, [-0.6, 3.6, 1.6]]];
const pillar = [[box(1.0, 0.5, 1.0, 0.06, 2), 0x6a4a68, [0, 0.25, 0]], [cyl(0.36, 0.42, 3.3, 12), 0x856080, [0, 2.1, 0]], [box(0.95, 0.4, 0.95, 0.06, 2), 0x6a4a68, [0, 3.9, 0]], [box(0.64, 1.7, 0.05, 0.02, 1), 0xb4243f, [0, 2.5, 0.42]], [cone(0.32, 0.4, 3), 0xb4243f, [0, 1.5, 0.42], [PI, 0, 0], [1, 1, 0.12]], [sph(0.15, 10, 8), 0xffc23a, [0, 2.7, 0.45], [0, 0, 0], [1, 1, 0.3]]];
export const bone = [[cap(0.05, 0.4, 6), 0xe8dcc0, [0, 0.08, 0], [0, 0, 1.45]], [sph(0.08, 7, 5), 0xe8dcc0, [0.26, 0.12, 0.03]], [sph(0.08, 7, 5), 0xe8dcc0, [-0.26, 0.06, 0.03]]];
function seaMat(c1, c2, hot) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: { value: 0 }, a: { value: new THREE.Color(c1) }, b: { value: new THREE.Color(c2) }, hot: { value: hot ? 1 : 0 } },
    vertexShader: `varying vec2 w; uniform float t; #include <fog_pars_vertex>
      void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xz; p.y+=sin(p.x*.9+t*1.3)*.09+sin(p.z*.7-t)*.07; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex>
      }`.replace(/#include/g, '\n#include').replace(/>\s/g, '>\n'),
    fragmentShader: `varying vec2 w; uniform float t,hot; uniform vec3 a,b; #include <fog_pars_fragment>
      vec2 h(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5); }
      float cell(vec2 p){ vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h(i+g); o=.5+.4*sin(t*.9+6.28*o); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);} return d2-d1; }
      void main(){ vec2 p=w*vec2(.42,.6)+vec2(t*.12,0.); float e=1.-smoothstep(.0,mix(.09,.28,hot),cell(p)); float g=.5+.5*sin(w.x*.3+t*.5+sin(w.y*.4)); 
      vec3 c=mix(a,b,clamp(e*mix(.65,1.,hot)+g*.22,0.,1.)); c*=1.+hot*(.25+e*.7); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`.replace(/#include <fog_pars_fragment>/, '\n#include <fog_pars_fragment>\n') });
}

const iceMat = addRim(new THREE.MeshStandardMaterial({ color: 0x8fdcff, roughness: 0.12, metalness: 0.1, emissive: 0x2f8fd0, emissiveIntensity: 0.35 }), 0.8, 0xe8fbff), glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false });
export function buildScenery(world, theme) {
  const TH = THEMES[theme], g = new THREE.Group(), r = rng(world.w * 7 + theme.length), land = landMat(theme), W = world.w, live = [];
  const tile = (x, y) => (x < 0 || x >= W ? 0 : world.tile(x, y));
  const top = (x) => { for (let y = world.h - 1; y >= 0; y--) if (tile(x, y) === T.GROUND) return y + 1; return 0; };
  const Z0 = -3.6, Z1 = 1.7;

  // --- walkable land
  const lumps = [], blades = [], tops = [], GC = TH.grass, onIce = (x) => world.ice.some(([a, b]) => x > a && x < b), [fr, fu] = !GC ? [] : [true, false].map((q) => cel({ map: fringeTex(theme, GC, q), alphaTest: 0.5, side: THREE.DoubleSide }, 0));
  for (let x = 0; x < W; x++) tops.push(top(x));
  for (let x = 0; x < W;) {
    const h = tops[x]; let e = x; while (e < W && tops[e] === h) e++;
    if (h) {
      g.add(slab(x, e, -7, h - 0.12, Z0, Z1, land));
      const L = tops[x - 1] >= h ? 0 : 0.1, R = tops[e] >= h ? 0 : 0.1;
      const c = mesh([[box(e - x + L + R, 0.36, Z1 - Z0 + 0.26, 0.13, 3), TH.cap, [(x + e + R - L) / 2, h - 0.18, (Z0 + Z1) / 2]]]); c.castShadow = false; c.receiveShadow = true; g.add(c);
      if (!GC) for (let i = x; i < e; i++) lumps.push([i + 0.5, h - 0.2, Z1 + 0.1, 0, [0.95, 0.42, 0.24], TH.lumps[i % 2]]);
      else for (const [z, y] of [[Z1 + 0.16, 0], [Z0 + 0.25, 0.3]]) { const w = e - x + 0.24, q = new THREE.PlaneGeometry(w, 1.05); q.translate((x + e) / 2, h - 0.08 + y * 0.6 - 0.02, z); const uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (x + uv.getX(i) * w) / 4.4 + y); const nn = q.attributes.normal; for (let i = 0; i < 4; i++) nn.setXYZ(i, -0.2, 0.9, 0.5); const m = new THREE.Mesh(q, y ? fu : fr); m.receiveShadow = false; if (!y) g.add(m); else { q.translate(0, 0.12, 0); g.add(m); } }
      for (const [a, b] of world.ice) { const p = Math.max(a, x), q = Math.min(b, e); if (q > p) { const m = new THREE.Mesh(box(q - p, 0.2, Z1 - Z0 - 0.1, 0.08, 3), iceMat); m.position.set((p + q) / 2, h - 0.065, (Z0 + Z1) / 2); m.receiveShadow = true; g.add(m); for (let i = p + 0.5; i < q; i += 1.3 + r()) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.7 + r() * 0.8), glintMat); s.rotation.set(-PI / 2, 0, -0.7); s.position.set(i, h + 0.041, r() * 2 - 1.2); g.add(s); } } }
      if (GC) for (let i = x + 0.3; i < e - 0.2; i += 0.5 + r() * 0.9) if (!onIce(i)) blades.push([i, h - 0.03, r() > 0.45 ? 1.25 + r() * 0.4 : -1.2 - r() * 1.6, r(), 0.8 + r() * 0.5]);
    }
    x = e;
  }
  scatter(g, [[box(1, 1, 1, 0.12, 2), 0xffffff]], lumps);
  scatter(g, tuft(TH.tuft || 0), blades);

  // --- stone, spikes, floating books
  for (let y = 0; y < world.h; y++) for (let x = 0; x < W; x++) {
    const t = tile(x, y);
    if (t === T.STONE) { const m = slab(x + 0.01, x + 0.99, y, y + 1, -1.3, 1.3, land, 0.1); g.add(m); }
    if (t === T.PLANK && tile(x - 1, y) !== T.PLANK) { let n = 1; while (tile(x + n, y) === T.PLANK) n++; const b = makeBook(n, x); b.root.position.set(x + n / 2, y + 1, 0); g.add(b.root); }
  }
  const spikes = []; for (let y = 0; y < world.h; y++) for (let x = 0; x < W; x++) if (tile(x, y) === T.SPIKE) for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) spikes.push([x + 0.27 + i * 0.46, y, -0.7 + k * 0.7, 0, 0.9 + ((i + k) % 2) * 0.2]);
  scatter(g, [[cone(0.19, 0.72, 4), 0xd9e0ee, [0, 0.36, 0], [0, 0.78, 0]], [cone(0.07, 0.27, 4), 0x2a2040, [0, 0.6, 0], [0, 0.78, 0]], [cyl(0.21, 0.24, 0.1, 8), 0x55506a, [0, 0.04, 0]]], spikes, { mat: shiny, shadow: true });

  // --- sea or lava filling the depths
  if (TH.sea) { const sea = seaMat(...TH.sea, TH.hot); const sm = new THREE.Mesh(new THREE.PlaneGeometry(W + 160, 90, 130, 24).rotateX(-PI / 2), sea); sm.position.set(W / 2, TH.seaY, -36); g.add(sm); live.push((t) => { sea.uniforms.t.value = theme === 'ruins' ? t * 0.25 : t; }); }
  if (theme === 'caves') for (let x = 0; x < W;) { if (tile(x, 0) !== T.LAVA) { x++; continue; } let e = x; while (tile(e, 0) === T.LAVA) e++;
    g.add(slab(x, e, -7, 0.58, Z0, Z1, land)); const m = seaMat(0xb03008, 0xffc040, true), q = new THREE.Mesh(new THREE.PlaneGeometry(e - x, 12, 24, 10).rotateX(-PI / 2), m); q.position.set((x + e) / 2, 0.74, -4.2); g.add(q); const gl = halo(0xff6a20, e - x + 6, 0.35); gl.position.set((x + e) / 2, 0.8, -3); gl.scale.y = 6; g.add(gl); live.push((t) => { m.uniforms.t.value = t; }); x = e; }

  // --- decoration on the strip, behind the path
  const taken = denSpace(world, theme);
  const deco = (every, zmin, zmax, prob = 1) => { const a = []; for (let x = 1; x < W - 1; x += every * (0.6 + r() * 0.8)) { const i = Math.floor(x); if (tops[i] && tops[i] === tops[i - 1] && tops[i] === tops[i + 1] && r() < prob && tile(i, tops[i]) === T.AIR && !(zmin < -1 && taken(x))) a.push([x, tops[i] - 0.02, zmin + r() * (zmax - zmin), r() * 6, 0.8 + r() * 0.5]); } return a; };
  const sky = joint([0, 0, 0]);
  if (theme === 'woods') {
    const grove = (spots, kind, near) => { scatter(g, near ? trunkA : trunkB, spots, { shadow: near }); scatter(g, crown(crownA, near ? 85 : 46, near ? 0.33 : 0.44, LEAVES[kind], kind.length), spots.map((q) => q.slice(0, 5)), { mat: leafMat('leaf'), shadow: near }); };
    const front = deco(9, -2.9, -2.4).map((q) => { q[4] *= 0.95; return q; }); grove(front.filter((_, i) => i % 3), 'sun', true); grove(front.filter((_, i) => !(i % 3)), 'bloom', true);
    scatter(g, crown(bushA, 70, 0.17, LEAVES.sun, 9), deco(5, -2.8, -1.8), { mat: leafMat('leaf'), shadow: true });
    for (const c of [0xff8fb8, 0xffffff, 0x9a8cff]) scatter(g, flower(c), deco(4, -2.3, -1.0).map((q) => { q[3] = 0; q[4] *= 0.75; return q; })); scatter(g, flower(0xffd23a), deco(8, 1.2, 1.5).map((q) => { q[3] = 0; q[4] *= 0.7; return q; }));
    const onHill = (q, dx, dz) => q[1] + q[4][1] * Math.sqrt(Math.max(0, 1 - (dx / q[4][0]) ** 2 - (dz / q[4][2]) ** 2)) - 0.15;
    const hills = [], a1 = [], a2 = [], a3 = [];
    for (let x = -30; x < W + 40; x += 6 + r() * 4) { const z = -11 - r() * 5, R = 6 + r() * 3; hills.push([x, -2.6, z, 0, [R, 3.0 + r() * 1.6, 5], [0x6cc24e, 0x7dcf58, 0x5fb54e][(r() * 3) | 0]]); const q = hills[hills.length - 1], u = r() * 2.4 - 1.2, v = 2.2 + r() * 1.4; a1.push([x + u, onHill(q, u, 1.2), z + 1.2, r() * 6, 1.0 + r() * 0.45]); (r() > 0.75 ? a3 : a2).push([x + v, onHill(q, v, 2), z + 2, r() * 6, 0.9 + r() * 0.4]); }
    for (let x = -40; x < W + 60; x += 7 + r() * 4) { const z = -25 - r() * 8; hills.push([x, -3, z, 0, [11 + r() * 6, 6.5 + r() * 4, 7], [0x67b487, 0x76c08e][(r() * 2) | 0]]); for (let i = 0; i < 2; i++) { const u = -4 + i * 5 + r() * 2.5, dz = 2 + r() * 2.5; a2.push([x + u, onHill(hills[hills.length - 1], u, dz), z + dz, r() * 6, 1.1 + r() * 0.6]); } }
    scatter(g, [[sph(1, 40, 24), 0xffffff]], hills); grove(a1, 'sun'); grove(a2, 'deep'); grove(a3, 'bloom');
    const cg = joint([0, 0, 0]); for (let i = 0, x = -60; x < W + 90; i++, x += 13 + r() * 10) { const big = i % 3 === 0, w = big ? 44 + r() * 14 : 20 + r() * 12, m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), flat(cloudTex(i % 4))); m.position.set(x, big ? 13 + r() * 4 : 20 + r() * 11, big ? -62 : -52 - r() * 8); if (r() > 0.5) m.scale.x = -1; m.renderOrder = big ? -8 : -7; cg.add(m); } g.add(cg); live.push((t) => { cg.position.x = Math.sin(t * 0.02) * 8; });
    const rt = rangeTex('', PEAKS).clone(); rt.wrapS = THREE.RepeatWrapping; rt.repeat.x = 2; rt.needsUpdate = true; const rg = new THREE.Mesh(new THREE.PlaneGeometry(230, 34), flat(rt)); rg.position.set(0, 6, -76); rg.renderOrder = -9; sky.add(rg); live.push(() => { rt.offset.x = sky.position.x * 0.0016; });
    const s1 = halo(0xfff0b0, 34, 0.55); s1.position.set(19, 27, -80); const s2 = halo(0xffffff, 10, 1); s2.position.copy(s1.position); sky.add(s1, s2);
  } else if (theme === 'caves') {
    const cols = [[0x2ce0e8, 0x9ffcff], [0xc05cff, 0xf0b8ff], [0xff6fb0, 0xffc4e0]];
    cols.forEach(([a, b], i) => { const near = deco(15, -3.0, -2.3), back = []; for (let x = -10 + i * 6; x < W + 20; x += 15 + r() * 9) back.push([x, r() * 4 - 1, -10 - r() * 9, r() * 6, 1.7 + r() * 1.9]);
      const m = addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: a, emissiveIntensity: 0.55 }), 1.6, b); scatter(g, crystal(a, b), near, { mat: m, shadow: true }); scatter(g, crystal(a, b), back, { mat: m });
      for (const s of near) { const h = halo(a, 4.4, 0.42); h.position.set(s[0], s[1] + 0.9, s[2] + 0.6); g.add(h); } for (const s of back) { const h = halo(a, s[4] * 4.6, 0.4); h.position.set(s[0], s[1] + s[4], s[2] + 0.5); g.add(h); } });
    scatter(g, crown(bushA, 60, 0.15, LEAVES.teal, 5), deco(7, -2.8, -1.8), { mat: leafMat('teal', 0x0a3a4a) }); scatter(g, shroom(0x3fd8ff), deco(6, -2.2, -1.1).map((s) => { s[4] *= 1.5; return s; })); scatter(g, bone, deco(15, -1.9, -1.1));
    const rock = [], hang = [], big = [];
    for (let x = -30; x < W + 40; x += 3.5 + r() * 3) { rock.push([x, -4, -8 - r() * 8, r() * 6, [1.4 + r(), 3.5 + r() * 4.5, 1.6], 0x3c4694]); hang.push([x, 19 + r() * 2, -5 - r() * 9, r() * 6, [0.9 + r() * 0.9, -(4 + r() * 6), 1.1], 0x39418c]); }
    for (let x = -40; x < W + 50; x += 7 + r() * 5) big.push([x, -6, -24 - r() * 10, r() * 6, [3.5 + r() * 2, 17 + r() * 16, 3], 0x3a5aa8]);
    scatter(g, [[rocky(new THREE.CylinderGeometry(0.22, 1, 2, 9, 7), 0.34), 0xffffff, [0, 1, 0]]], rock.concat(big)); scatter(g, [[rocky(new THREE.CylinderGeometry(0.05, 1, 1, 9, 6), 0.3, 4), 0xffffff, [0, 0.5, 0]]], hang.map((s) => { s[4][1] = -s[4][1]; s[6] = PI; return s; }));
    const gs = []; for (let x = 6; x < W; x += 18 + r() * 12) gs.push([x, -1, -7 - r() * 4, 0, [6, 9 + r() * 9, 6]]); scatter(g, shroom(0x3a6fd8), gs, { mat: addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x1f4fc0, emissiveIntensity: 0.35 }), 1.2, 0x80e0ff) });
    const s1 = halo(0x4fd8ff, 70, 0.4); s1.position.set(8, 4, -70); sky.add(s1);
  } else if (theme !== 'keep') decorate(theme, { g, sky, live, W, r, deco, tops, world });
  else {
    const pl = deco(8, -3.1, -2.9).filter((s) => !world.arena || s[0] < world.arena.x0 - 1).map((s) => [s[0], s[1], s[2], 0, 1]);
    if (world.arena) for (let x = world.arena.x0 + 0.6; x <= world.arena.x1; x += 3.55) pl.push([x, world.arena.floor, -3.0, 0, 1.15]);
    scatter(g, pillar, pl, { shadow: true });
    const torch = pl.map((s) => { const f = mesh([[cone(0.16, 0.5, 8), 0xffb030, [0, 0.25, 0]], [cone(0.09, 0.32, 8), 0xfff2a0, [0, 0.2, 0.06]]], glow, false), h = halo(0xff8a30, 4, 0.6); f.position.set(s[0], s[1] + 4.12 * s[4], s[2]); h.position.set(s[0], s[1] + 4.4 * s[4], s[2] + 0.4); g.add(f, h); return [f, h]; });
    live.push((t) => torch.forEach(([f, h], i) => { f.scale.set(1, 1 + Math.sin(t * 13 + i * 2) * 0.2, 1); h.material.opacity = 0.5 + Math.sin(t * 11 + i * 3) * 0.08; }));
    scatter(g, bone, deco(9, -2, -1.1));
    const tw = [], tf = [], mt = [], wall = [];
    for (let x = -20; x < W + 30; x += 12 + r() * 6) tw.push([x, -3 + r() * 2, -13 - r() * 4, 0, 0.85 + r() * 0.35]); for (let x = -40; x < W + 50; x += 10 + r() * 6) tf.push([x, -2 + r() * 5, -30 - r() * 8, 0, 1.2 + r() * 0.7]);
    for (let x = -30; x < W + 40; x += 9) wall.push([x, 0.5, -15.5, 0, 1]);
    for (let x = -70; x < W + 90; x += 11 + r() * 8) mt.push([x, -4, -56 - r() * 8, r() * 6, [10 + r() * 6, 19 + r() * 16, 8], 0x6a2f66]);
    scatter(g, tower, tw.concat(tf)); scatter(g, towerWin, tw.concat(tf), { mat: glow }); scatter(g, [[rocky(new THREE.CylinderGeometry(0.02, 1, 1, 11, 7), 0.3, 2), 0xffffff, [0, 0.5, 0]]], mt);
    scatter(g, [[box(9.1, 6, 1, 0.05, 1), 0x553660, [0, 1, 0]], ...[-3.4, -1.1, 1.1, 3.4].map((x) => [box(1.2, 0.9, 1, 0.08, 1), 0x553660, [x, 4.4, 0]])], wall);
    const s1 = halo(0xffb060, 60, 0.7); s1.position.set(-6, 8, -84); const moon = new THREE.Mesh(sph(6, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffe9c0, fog: false })), s2 = halo(0xffd890, 32, 0.7); moon.position.set(20, 21, -90); s2.position.copy(moon.position); sky.add(s1, moon, s2);
  }

  // --- sky dome, lights
  const [c1, c2, c3] = TH.sky.map((c) => new THREE.Color(c));
  const domeM = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: c1 }, b: { value: c2 }, c: { value: c3 } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b,c; void main(){ float h=p.y; vec3 k=mix(c,b,smoothstep(-.02,.16,h)); k=mix(k,a,smoothstep(.12,.5,h)); gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' }));
  domeM.renderOrder = -10; sky.add(domeM);
  buildDen(world, theme, g, live);
  return { group: g, sky, update: (t) => live.forEach((f) => f(t)) };
}
