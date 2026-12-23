// Turns a level grid into land, sky and distance for each of the three chapters.
import * as THREE from 'three';
import { T } from './sim.js';
import { sph, dome, box, cap, cone, cyl, tor, ico, merge, mesh, joint, rng, halo, clay, shiny, glow, addRim } from './kit.js';
import { makeBook } from './props.js';
const PI = Math.PI;

export const THEMES = {
  woods: { sky: ['#2e8fe6', '#8fd3f7', '#fff0c4'], fog: 0xc4e6ee, near: 26, far: 105, sun: 0xfff0d0, sunI: 2.9, hemi: [0xbfe0ff, 0x6a8a48, 1.0], sea: [0x1f8fc4, 0x7fe0ea], seaY: -0.9, dust: 0xfff4c0, rim: 0xffe9c8 },
  caves: { sky: ['#0a0c2c', '#1c2463', '#2f6f93'], fog: 0x1d2c66, near: 20, far: 72, sun: 0xe6e4ff, sunI: 2.7, hemi: [0xa6b4ff, 0x3a7a8c, 1.6], sea: [0x0a4f7a, 0x35f0d8], seaY: -0.9, dust: 0x7ffff0, rim: 0x9fe8ff },
  keep: { sky: ['#1e0f45', '#a3325f', '#ffa04a'], fog: 0x8c3a58, near: 24, far: 92, sun: 0xffc898, sunI: 2.8, hemi: [0xecb0d0, 0xb05a34, 1.45], sea: [0xc42a06, 0xffc23a], seaY: 0.72, dust: 0xffa040, rim: 0xffc090 },
};

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size, rng(5));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TEX = {
  // the land is made of stacked storybook pages
  woods: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#dba76a'; g.fillRect(0, 0, s, s);
    let y = 0; const cols = ['#e9bd80', '#d79c5c', '#f0cd95', '#cf9150', '#e3b071'];
    for (let i = 0; y < s; i++) { const h = 11 + r() * 20; g.fillStyle = cols[i % 5]; g.fillRect(0, y, s, h); g.fillStyle = 'rgba(110,60,25,.38)'; g.fillRect(0, y + h - 2.5, s, 2.5); g.fillStyle = 'rgba(255,245,215,.45)'; g.fillRect(0, y, s, 2); y += h; }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(120,70,30,.3)'; g.beginPath(); g.roundRect(r() * s, r() * s, 14 + r() * 34, 5 + r() * 7, 4); g.fill(); }
  }),
  caves: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#4a4f94'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 95; i++) { const x = r() * s, y = r() * s, w = 34 + r() * 72; for (const [ox, oy] of [[0, 0], [-s, 0], [s, 0], [0, s], [0, -s]]) { g.fillStyle = ['#565ca8', '#434787', '#6169b6', '#3b3f7a'][i % 4]; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + w, y + oy + w * 0.2); g.lineTo(x + ox + w * 0.8, y + oy + w * 0.7); g.lineTo(x + ox + w * 0.12, y + oy + w * 0.62); g.fill(); } }
    for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(120,255,240,.55)'; g.beginPath(); g.arc(r() * s, r() * s, 1.5 + r() * 3, 0, 7); g.fill(); }
  }),
  keep: () => canvasTex(512, (g, s, r) => {
    g.fillStyle = '#4e3350'; g.fillRect(0, 0, s, s); const h = 64;
    for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * 128 + (j % 2) * 64, v = (r() * 5) | 0; for (const o of i < 0 ? [0, s + 128 * 0] : [0]) { g.fillStyle = ['#86607f', '#7a5574', '#926b88', '#75506e', '#8b6480'][v]; g.beginPath(); g.roundRect(x + 4 + o, j * h + 4, 120, 56, 9); g.fill(); g.fillStyle = 'rgba(255,220,220,.16)'; g.fillRect(x + 10 + o, j * h + 6, 108, 5); g.fillStyle = 'rgba(30,8,35,.25)'; g.fillRect(x + 10 + o, j * h + 52, 108, 6); } }
  }),
};
const texCache = {};
function landMat(theme) {
  if (!texCache[theme]) { const t = TEX[theme](); texCache[theme] = addRim(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.6, roughness: 0.9 }), 0.25); }
  return texCache[theme];
}
// Box whose texture is laid out in world units, so neighbouring pieces match.
function slab(x0, x1, y0, y1, z0, z1, mat, r = 0.05) {
  const g = box(x1 - x0, y1 - y0, z1 - z0, r, 2); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, k = 0.25;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) * k, p.getY(i) * k); else if (ax >= ay) uv.setXY(i, p.getZ(i) * k, p.getY(i) * k); else uv.setXY(i, p.getX(i) * k, p.getZ(i) * k); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
// Scatter one sculpted shape many times; split along x so off-screen stretches are skipped.
function scatter(group, parts, spots, { mat = clay, shadow = false } = {}) {
  if (!spots.length) return; const geo = merge(parts), chunks = new Map();
  for (const s of spots) { const k = Math.floor(s[0] / 36); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(s); }
  for (const list of chunks.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = shadow;
    list.forEach(([x, y, z, ry = 0, sc = 1, tint, rz = 0], i) => { const a = Array.isArray(sc) ? sc : [sc, sc, sc]; im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz)), S.set(...a))); if (tint !== undefined) im.setColorAt(i, new THREE.Color(tint)); });
    group.add(im);
  }
}

const LEAF = [0x4fae3f, 0x66c04a, 0x3d9a44];
const roundTree = [[cyl(0.16, 0.28, 3.2, 9), 0x8a5a38, [0, 1.6, 0]], [cap(0.09, 0.8, 6), 0x8a5a38, [0.4, 2.7, 0], [0, 0, -0.8]], [ico(1.25), LEAF[0], [0, 4.1, 0]], [ico(0.95), LEAF[1], [0.85, 3.6, 0.25]], [ico(0.9), LEAF[2], [-0.9, 3.55, 0.1]], [ico(0.8), LEAF[1], [0.15, 4.95, 0.1]], [ico(0.7), LEAF[1], [-0.35, 3.7, 0.8]]];
const pineTree = [[cyl(0.14, 0.24, 1.6, 8), 0x7a4e30, [0, 0.8, 0]], ...[0, 1, 2, 3].map((i) => [cone(1.35 - i * 0.28, 1.5, 11), i % 2 ? 0x2f8a56 : 0x3a9c60, [0, 1.9 + i * 0.85, 0]])];
const bush = [[ico(0.5), LEAF[0], [0, 0.3, 0]], [ico(0.4), LEAF[1], [0.45, 0.24, 0.1]], [ico(0.38), LEAF[2], [-0.45, 0.22, 0.05]], ...[[0.1, 0.62, 0.35], [0.5, 0.42, 0.42], [-0.4, 0.42, 0.38]].map((p) => [sph(0.055, 7, 5), 0xff5a7a, p])];
const flower = (c) => [[cyl(0.018, 0.018, 0.34, 5), 0x3f9a3f, [0, 0.17, 0]], ...[0, 1, 2, 3, 4].map((i) => [sph(0.065, 7, 5), c, [Math.sin(i * 1.257) * 0.085, 0.37 + Math.cos(i * 1.257) * 0.085, 0], [0, 0, 0], [1, 1, 0.5]]), [sph(0.05, 7, 5), 0xffd23a, [0, 0.37, 0.035]]];
const tuft = (c) => [-0.32, -0.1, 0.12, 0.34].map((a, i) => [cone(0.035, 0.3 + (i % 2) * 0.1, 4), c, [a * 0.32, 0.14, (i % 2) * 0.05], [0, 0, -a]]);
const shroom = (c) => [[cyl(0.05, 0.075, 0.22, 8), 0xffefd2, [0, 0.11, 0]], [dome(0.19, PI * 0.5), c, [0, 0.19, 0], [0, 0, 0], [1, 0.8, 1]], [sph(0.035, 6, 5), 0xffffff, [0.06, 0.31, 0.1]], [sph(0.03, 6, 5), 0xffffff, [-0.09, 0.27, 0.11]]];
const pencil = [[cyl(0.13, 0.13, 1.5, 6), 0xffc02a, [0, 0.75, 0]], [cyl(0.135, 0.135, 0.13, 10), 0xb9c0cc, [0, 0.08, 0]], [cone(0.13, 0.32, 6), 0xf2d2a0, [0, 1.66, 0]], [cone(0.05, 0.13, 6), 0x33303c, [0, 1.77, 0]]];
const cloud = [[ico(1.2), 0xffffff, [0, 0, 0]], [ico(0.95), 0xffffff, [1.15, -0.18, 0]], [ico(0.9), 0xffffff, [-1.15, -0.22, 0.1]], [ico(0.65), 0xffffff, [2.0, -0.4, 0]], [ico(0.6), 0xffffff, [-1.95, -0.42, 0]], [ico(0.75), 0xffffff, [0.45, 0.62, 0]]];
const crystal = (a, b) => [[0, 1.5, 0, 0, 0.3], [0.38, 0.95, 0.1, -0.45, 0.2], [-0.36, 1.05, 0.05, 0.4, 0.22], [0.1, 0.65, 0.3, -0.15, 0.17]].flatMap(([x, h, z, rz, r], i) => [[cyl(r, r * 0.8, h, 6), i % 2 ? b : a, [x, h / 2, z], [0, 0.3, rz]], [cone(r, r * 1.5, 6), b, [x - Math.sin(rz) * (h / 2 + r * 0.72), h / 2 + Math.cos(rz) * (h / 2 + r * 0.72), z], [0, 0.3, rz]]]);
const tower = [[cyl(1.5, 1.75, 11, 16), 0x5b3a66, [0, 5.5, 0]], [cyl(1.95, 1.6, 0.9, 16), 0x6c4676, [0, 11.2, 0]], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [box(0.6, 0.7, 0.5, 0.06, 1), 0x6c4676, [Math.sin(i * PI / 4) * 1.7, 11.9, Math.cos(i * PI / 4) * 1.7], [0, i * PI / 4, 0]]), [cone(1.75, 4, 16), 0x8e2448, [0, 13.8, 0]], [cyl(0.05, 0.05, 1.4, 6), 0x3a2340, [0, 16.3, 0]], [box(0.9, 0.5, 0.04, 0.02, 1), 0xffb43a, [0.48, 16.65, 0]]];
const towerWin = [[box(0.42, 0.95, 0.1, 0.05, 1), 0xffc45a, [0, 8.6, 1.6]], [box(0.36, 0.8, 0.1, 0.05, 1), 0xffa53a, [0.65, 5.9, 1.52]], [box(0.36, 0.8, 0.1, 0.05, 1), 0xffb44a, [-0.6, 3.6, 1.6]]];
const pillar = [[box(1.0, 0.5, 1.0, 0.06, 2), 0x6a4a68, [0, 0.25, 0]], [cyl(0.36, 0.42, 3.3, 12), 0x856080, [0, 2.1, 0]], [box(0.95, 0.4, 0.95, 0.06, 2), 0x6a4a68, [0, 3.9, 0]], [box(0.64, 1.7, 0.05, 0.02, 1), 0xb4243f, [0, 2.5, 0.42]], [cone(0.32, 0.4, 3), 0xb4243f, [0, 1.5, 0.42], [PI, 0, 0], [1, 1, 0.12]], [sph(0.15, 10, 8), 0xffc23a, [0, 2.7, 0.45], [0, 0, 0], [1, 1, 0.3]]];
const bone = [[cap(0.05, 0.4, 6), 0xe8dcc0, [0, 0.08, 0], [0, 0, 1.45]], [sph(0.08, 7, 5), 0xe8dcc0, [0.26, 0.12, 0.03]], [sph(0.08, 7, 5), 0xe8dcc0, [-0.26, 0.06, 0.03]]];
const bookStack = [[0, 0.3, 0, 2.6, 0xb8434a], [0.15, 0.9, 0.2, 2.3, 0x3a76b8], [-0.1, 1.5, -0.15, 2.4, 0x3f9a72], [0.1, 2.05, 0.3, 1.9, 0xd9942e]].flatMap(([x, y, r, w, c], i) => [[box(w, 0.13, 1.8, 0.05, 1), c, [x, y + 0.2, 0], [0, r, 0]], [box(w, 0.13, 1.8, 0.05, 1), c, [x, y - 0.2, 0], [0, r, 0]], [box(w - 0.15, 0.34, 1.65, 0.02, 1), 0xf7e6bf, [x, y, 0], [0, r, 0]]]);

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

export function buildScenery(world, theme) {
  const TH = THEMES[theme], g = new THREE.Group(), r = rng(world.w * 7 + theme.length), land = landMat(theme), W = world.w, live = [];
  const tile = (x, y) => (x < 0 || x >= W ? 0 : world.tile(x, y));
  const top = (x) => { for (let y = world.h - 1; y >= 0; y--) if (tile(x, y) === T.GROUND) return y + 1; return 0; };
  const Z0 = -3.6, Z1 = 1.7;

  // --- walkable land
  const capCol = { woods: [0x4fb02f, 0x74cf3c], caves: [0x3d8fae, 0x56c4c4], keep: [0x9a7690, 0xb58ea6] }[theme];
  const lumps = [], blades = [], tops = [];
  for (let x = 0; x < W; x++) tops.push(top(x));
  for (let x = 0; x < W;) {
    const h = tops[x]; let e = x; while (e < W && tops[e] === h) e++;
    if (h) {
      g.add(slab(x, e, -7, h - 0.12, Z0, Z1, land));
      const L = tops[x - 1] >= h ? 0 : 0.1, R = tops[e] >= h ? 0 : 0.1;
      const c = mesh([[box(e - x + L + R, 0.36, Z1 - Z0 + 0.26, 0.13, 3), capCol[0], [(x + e + R - L) / 2, h - 0.18, (Z0 + Z1) / 2]]]); c.castShadow = false; c.receiveShadow = true; g.add(c);
      if (theme === 'keep') for (let i = x; i < e; i++) lumps.push([i + 0.5, h - 0.2, Z1 + 0.1, 0, [0.95, 0.42, 0.24], i % 2 ? 0xc9a2b8 : 0xa98098]);
      else for (let i = x; i < e; i += 0.42) lumps.push([Math.min(e - 0.12, i + 0.2), h - 0.3 - r() * 0.1, Z1 + 0.06, 0, [0.29 + r() * 0.08, 0.2 + r() * 0.2, 0.13], r() > 0.5 ? capCol[0] : capCol[1]]);
      if (theme !== 'keep') for (let i = x + 0.3; i < e - 0.2; i += 0.5 + r() * 0.9) blades.push([i, h - 0.03, r() > 0.45 ? 1.25 + r() * 0.4 : -1.2 - r() * 1.6, r(), 0.8 + r() * 0.5]);
    }
    x = e;
  }
  scatter(g, [[theme === 'keep' ? box(1, 1, 1, 0.12, 2) : sph(1, 10, 8), 0xffffff]], lumps, { shadow: false });
  scatter(g, tuft(theme === 'caves' ? 0x5fe0d0 : 0x6fce48), blades);

  // --- stone, spikes, floating books
  for (let y = 0; y < world.h; y++) for (let x = 0; x < W; x++) {
    const t = tile(x, y);
    if (t === T.STONE) { const m = slab(x + 0.01, x + 0.99, y, y + 1, -1.3, 1.3, land, 0.1); g.add(m); }
    if (t === T.PLANK && tile(x - 1, y) !== T.PLANK) { let n = 1; while (tile(x + n, y) === T.PLANK) n++; const b = makeBook(n, x); b.root.position.set(x + n / 2, y + 1, 0); g.add(b.root); }
  }
  const spikes = []; for (let y = 0; y < world.h; y++) for (let x = 0; x < W; x++) if (tile(x, y) === T.SPIKE) for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) spikes.push([x + 0.27 + i * 0.46, y, -0.7 + k * 0.7, 0, 0.9 + ((i + k) % 2) * 0.2]);
  scatter(g, [[cone(0.19, 0.72, 4), 0xd9e0ee, [0, 0.36, 0], [0, 0.78, 0]], [cone(0.07, 0.27, 4), 0x2a2040, [0, 0.6, 0], [0, 0.78, 0]], [cyl(0.21, 0.24, 0.1, 8), 0x55506a, [0, 0.04, 0]]], spikes, { mat: shiny, shadow: true });

  // --- sea or lava filling the depths
  const sea = seaMat(...TH.sea, theme === 'keep'); const sm = new THREE.Mesh(new THREE.PlaneGeometry(W + 160, 90, 130, 24).rotateX(-PI / 2), sea); sm.position.set(W / 2, TH.seaY, -36); g.add(sm); live.push((t) => { sea.uniforms.t.value = t; });
  if (theme === 'caves') for (let x = 0; x < W;) { if (tile(x, 0) !== T.LAVA) { x++; continue; } let e = x; while (tile(e, 0) === T.LAVA) e++;
    const m = seaMat(0xb03008, 0xffc040, true), q = new THREE.Mesh(new THREE.PlaneGeometry(e - x, 12, 24, 10).rotateX(-PI / 2), m); q.position.set((x + e) / 2, 0.74, -4.2); g.add(q); const gl = halo(0xff6a20, e - x + 6, 0.35); gl.position.set((x + e) / 2, 0.8, -3); gl.scale.y = 6; g.add(gl); live.push((t) => { m.uniforms.t.value = t; }); x = e; }

  // --- decoration on the strip, behind the path
  const deco = (every, zmin, zmax, prob = 1) => { const a = []; for (let x = 1; x < W - 1; x += every * (0.6 + r() * 0.8)) { const i = Math.floor(x); if (tops[i] && tops[i] === tops[i - 1] && tops[i] === tops[i + 1] && r() < prob && tile(i, tops[i]) === T.AIR) a.push([x, tops[i] - 0.02, zmin + r() * (zmax - zmin), r() * 6, 0.8 + r() * 0.5]); } return a; };
  const sky = joint([0, 0, 0]);
  if (theme === 'woods') {
    scatter(g, roundTree, deco(11, -3.0, -2.5).map((s) => { s[4] *= 0.9; return s; }), { shadow: true });
    scatter(g, bush, deco(7, -2.8, -1.9), { shadow: true });
    for (const c of [0xff6fa3, 0xffffff, 0xb07cff]) scatter(g, flower(c), deco(5, -2.4, -1.1));
    scatter(g, flower(0xffa63a), deco(9, 1.2, 1.55)); scatter(g, shroom(0xe8483f), deco(12, -2.0, -1.2));
    scatter(g, pencil, deco(17, -3.2, -2.9).flatMap(([x, y, z]) => [0, 1, 2].map((i) => [x + i * 0.62, y, z, i, 0.7 + (i % 2) * 0.12, undefined, (i - 1) * 0.06])), { shadow: true });
    const hills = [], trees = [], pines = [], far = [];
    for (let x = -30; x < W + 40; x += 6 + r() * 4) { const z = -11 - r() * 5, R = 5 + r() * 3; hills.push([x, -2.6, z, 0, [R, 3.3 + r() * 2.0, 4.5], [0x74c95a, 0x86d468, 0x68bd5a][(r() * 3) | 0]]); trees.push([x + r() * 3, 0.2, z + 1, r() * 6, 1.15 + r() * 0.5], [x + 3 + r() * 3, -0.4, z + 2, r() * 6, 0.9 + r() * 0.4]); }
    for (let x = -40; x < W + 60; x += 9 + r() * 6) { const z = -24 - r() * 8, R = 10 + r() * 6; hills.push([x, -3, z, 0, [R, 8 + r() * 5, 6], [0x7cc987, 0x8cd49a][(r() * 2) | 0]]); for (let i = 0; i < 3; i++) pines.push([x - 6 + i * 5 + r() * 2, 2.8 + r() * 1.5, z + 4.6, r() * 6, 1.3 + r() * 0.7]); }
    for (let x = -60; x < W + 90; x += 17 + r() * 9) far.push([x, -4, -52 - r() * 12, r(), [15 + r() * 9, 21 + r() * 14, 9], [0x9cc6de, 0xaed2e4][(r() * 2) | 0]]);
    scatter(g, [[sph(1, 28, 18), 0xffffff]], hills); scatter(g, [[sph(1, 24, 16), 0xffffff]], far); scatter(g, roundTree, trees); scatter(g, pineTree, pines);
    const st = []; for (let x = 22; x < W; x += 34 + r() * 14) st.push([x, 1.6, -9.2, r() * 0.8 - 0.4, 1.5 + r() * 0.5]); scatter(g, bookStack, st);
    const cl = []; for (let x = -50; x < W + 70; x += 12 + r() * 9) cl.push([x, 15 + r() * 11, -38 - r() * 18, 0, [1.7 + r() * 1.5, 1.2 + r() * 0.6, 1]]);
    const cm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.93 }), cg = joint([0, 0, 0]); scatter(cg, cloud.map(([a, , p]) => [a, p[1] > 0.3 ? 0xffffff : p[1] < -0.3 ? 0xd9ecf8 : 0xf4fbff, p]), cl, { mat: cm }); g.add(cg); live.push((t) => { cg.position.x = Math.sin(t * 0.03) * 6; });
    const s1 = halo(0xffe9a0, 40, 0.6); s1.position.set(17, 22, -80); const s2 = halo(0xffffff, 12, 1); s2.position.copy(s1.position); sky.add(s1, s2);
  } else if (theme === 'caves') {
    const cols = [[0x2ce0e8, 0x9ffcff], [0xc05cff, 0xf0b8ff], [0xff6fb0, 0xffc4e0]];
    cols.forEach(([a, b], i) => { const near = deco(15, -3.0, -2.3), back = []; for (let x = -10 + i * 6; x < W + 20; x += 15 + r() * 9) back.push([x, r() * 4 - 1, -10 - r() * 9, r() * 6, 1.7 + r() * 1.9]);
      const m = addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: a, emissiveIntensity: 0.55 }), 1.6, b); scatter(g, crystal(a, b), near, { mat: m, shadow: true }); scatter(g, crystal(a, b), back, { mat: m });
      for (const s of near) { const h = halo(a, 4.4, 0.42); h.position.set(s[0], s[1] + 0.9, s[2] + 0.6); g.add(h); } for (const s of back) { const h = halo(a, s[4] * 4.6, 0.4); h.position.set(s[0], s[1] + s[4], s[2] + 0.5); g.add(h); } });
    scatter(g, shroom(0x3fd8ff), deco(6, -2.2, -1.1).map((s) => { s[4] *= 1.5; return s; })); scatter(g, bone, deco(15, -1.9, -1.1));
    const rock = [], hang = [], big = [];
    for (let x = -30; x < W + 40; x += 3.5 + r() * 3) { rock.push([x, -4, -8 - r() * 8, r() * 6, [1.4 + r(), 3.5 + r() * 4.5, 1.6], 0x3c4694]); hang.push([x, 19 + r() * 2, -5 - r() * 9, r() * 6, [0.9 + r() * 0.9, -(4 + r() * 6), 1.1], 0x39418c]); }
    for (let x = -40; x < W + 50; x += 7 + r() * 5) big.push([x, -6, -24 - r() * 10, r() * 6, [3.5 + r() * 2, 17 + r() * 16, 3], 0x3a5aa8]);
    scatter(g, [[cone(1, 2, 7), 0xffffff, [0, 1, 0]]], rock.concat(big)); scatter(g, [[cone(1, 1, 7), 0xffffff, [0, 0.5, 0]]], hang.map((s) => { s[4][1] = -s[4][1]; s[6] = PI; return s; }));
    const gs = []; for (let x = 6; x < W; x += 18 + r() * 12) gs.push([x, -1, -7 - r() * 4, 0, [6, 9 + r() * 9, 6]]); scatter(g, shroom(0x3a6fd8), gs, { mat: addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x1f4fc0, emissiveIntensity: 0.35 }), 1.2, 0x80e0ff) });
    const s1 = halo(0x4fd8ff, 70, 0.4); s1.position.set(8, 4, -70); sky.add(s1);
  } else {
    const pl = deco(8, -3.1, -2.9).filter((s) => !world.arena || s[0] < world.arena.x0 - 1).map((s) => [s[0], s[1], s[2], 0, 1]);
    if (world.arena) for (let x = world.arena.x0 + 0.6; x <= world.arena.x1; x += 3.55) pl.push([x, world.arena.floor, -3.0, 0, 1.15]);
    scatter(g, pillar, pl, { shadow: true });
    const torch = pl.map((s) => { const f = mesh([[cone(0.16, 0.5, 8), 0xffb030, [0, 0.25, 0]], [cone(0.09, 0.32, 8), 0xfff2a0, [0, 0.2, 0.06]]], glow, false), h = halo(0xff8a30, 4, 0.6); f.position.set(s[0], s[1] + 4.12 * s[4], s[2]); h.position.set(s[0], s[1] + 4.4 * s[4], s[2] + 0.4); g.add(f, h); return [f, h]; });
    live.push((t) => torch.forEach(([f, h], i) => { f.scale.set(1, 1 + Math.sin(t * 13 + i * 2) * 0.2, 1); h.material.opacity = 0.5 + Math.sin(t * 11 + i * 3) * 0.08; }));
    scatter(g, bone, deco(9, -2, -1.1)); scatter(g, bookStack, deco(21, -2.6, -2.4).map((s) => { s[4] = 0.55; return s; }), { shadow: true });
    const tw = [], tf = [], mt = [], wall = [];
    for (let x = -20; x < W + 30; x += 12 + r() * 6) tw.push([x, -3 + r() * 2, -13 - r() * 4, 0, 0.85 + r() * 0.35]); for (let x = -40; x < W + 50; x += 10 + r() * 6) tf.push([x, -2 + r() * 5, -30 - r() * 8, 0, 1.2 + r() * 0.7]);
    for (let x = -30; x < W + 40; x += 9) wall.push([x, 0.5, -15.5, 0, 1]);
    for (let x = -70; x < W + 90; x += 11 + r() * 8) mt.push([x, -4, -56 - r() * 8, r() * 6, [10 + r() * 6, 19 + r() * 16, 8], 0x6a2f66]);
    scatter(g, tower, tw.concat(tf)); scatter(g, towerWin, tw.concat(tf), { mat: glow }); scatter(g, [[cone(1, 1, 7), 0xffffff, [0, 0.5, 0]]], mt);
    scatter(g, [[box(9.1, 6, 1, 0.05, 1), 0x553660, [0, 1, 0]], ...[-3.4, -1.1, 1.1, 3.4].map((x) => [box(1.2, 0.9, 1, 0.08, 1), 0x553660, [x, 4.4, 0]])], wall);
    const s1 = halo(0xffb060, 60, 0.7); s1.position.set(-6, 8, -84); const moon = new THREE.Mesh(sph(6, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffe9c0, fog: false })), s2 = halo(0xffd890, 32, 0.7); moon.position.set(20, 21, -90); s2.position.copy(moon.position); sky.add(s1, moon, s2);
  }

  // --- sky dome, lights
  const [c1, c2, c3] = TH.sky.map((c) => new THREE.Color(c));
  const domeM = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: c1 }, b: { value: c2 }, c: { value: c3 } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b,c; void main(){ float h=p.y; vec3 k=mix(c,b,smoothstep(-.02,.16,h)); k=mix(k,a,smoothstep(.12,.5,h)); gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' }));
  domeM.renderOrder = -10; sky.add(domeM);
  return { group: g, sky, update: (t) => live.forEach((f) => f(t)) };
}
