// Things you find along the way: books, stars, blocks, lanterns, portals.
import * as THREE from 'three';
import { sph, dome, box, cap, cone, cyl, tor, mesh, joint, halo, clay, shiny, glow, addRim, cel } from './kit.js';
const PI = Math.PI;

export function starGeo(R, r, d) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * PI / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: R * 0.14, bevelThickness: d * 0.5, bevelSegments: 3 });
  g.translate(0, 0, -d / 2); return g;
}
function heartGeo(k) {
  const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.85, 0.05, -0.55, 0.68, 0, 0.28); s.bezierCurveTo(0.55, 0.68, 0.85, 0.05, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 12 }); g.translate(0, 0, -0.08); g.scale(k, k, k); return g;
}

const goldMat = cel({ color: 0xffc322, emissive: 0xff9a00, emissiveIntensity: 0.3 }, 1.1);
let star;
export function makeStar() { star ||= starGeo(0.27, 0.135, 0.08); const m = new THREE.Mesh(star, goldMat); m.castShadow = true; return m; }

const COVERS = [0x6b2338, 0x25456f, 0x1f5b52, 0x4b2b70, 0x6a3f22];
export function makeBook(w, i = 0, flying = false) {
  const c = COVERS[i % COVERS.length], h = 0.46, d = 2.1, G = 0xe8b04a, dk = new THREE.Color(c).multiplyScalar(0.6).getHex(), X = w / 2, Z = d / 2;
  const g = joint([0, 0, 0], mesh([
    [box(w, 0.085, d, 0.035), c, [0, -0.0425, 0]], [box(w, 0.085, d, 0.035), c, [0, -h + 0.0425, 0]], [box(0.12, h, d, 0.055), dk, [-X + 0.05, -h / 2, 0]],
    [box(w - 0.2, h - 0.15, d - 0.16, 0.015), 0xe9d3a0, [0.02, -h / 2, 0]], ...[0, 1, 2, 3, 4].map((k) => [box(w - 0.2, 0.007, 0.01, 0.002), 0xa88650, [0.02, -0.125 - k * 0.052, Z - 0.076]]),
    ...[-1, 1].flatMap((sx) => [0, 1].map((q) => [box(0.24, 0.1, 0.3, 0.02), G, [sx * (X - 0.1), q ? -h + 0.0425 : -0.0425, Z - 0.13]])), ...[0.3, 0.7].map((q) => [box(0.09, h + 0.02, 0.05, 0.012), G, [-X + w * q, -h / 2, Z - 0.02]]),
    [box(w - 0.6, 0.008, 0.045, 0.003), G, [0, 0.001, Z - 0.35]], [box(w - 0.6, 0.008, 0.045, 0.003), G, [0, 0.001, -Z + 0.35]],
  ]), mesh([[tor(0.42, 0.018, 6.2832, 40), 0x8ff0ff, [0, 0.004, 0], [PI / 2, 0, 0]], [tor(0.3, 0.01, 6.2832, 36), 0x8ff0ff, [0, 0.004, 0], [PI / 2, 0, 0]], ...[0, 1, 2].map((k) => [box(0.56, 0.012, 0.018, 0.003), 0x8ff0ff, [0, 0.003, 0], [0, k * 1.047, 0]])], glow, false));
  const wings = [];
  if (flying) for (const s of [-1, 1]) {
    const f = []; for (let k = 0; k < 4; k++) f.push([cap(0.09 - k * 0.008, 0.62 - k * 0.11, 8), k % 2 ? 0xffffff : 0xd9e6ff, [s * (0.36 - k * 0.03), 0.02 - k * 0.12, 0], [0, 0, -s * (1.0 + k * 0.17)], [1, 1, 0.4]]);
    const w1 = joint([s * w / 2, -0.12, 0.2], mesh(f)); wings.push(w1); g.add(w1);
  }
  return { root: g, update(t) { wings.forEach((o, k) => { o.rotation.z = (k ? 1 : -1) * (Math.sin(t * 8 + i) * 0.45 + 0.1); }); } };
}

export function makeBrick([a, b, m]) {
  return mesh([[box(0.94, 0.94, 0.94, 0.05), m], ...[-1, 0, 1].flatMap((r) => (r ? [-0.25, 0.25] : [-0.5, 0, 0.5]).map((x) => { const w = Math.abs(x) === 0.5 ? 0.24 : 0.47; return [box(w, 0.29, 1.0, 0.05), (r + x * 4) % 2 ? a : b, [Math.sign(x) * (Math.abs(x) === 0.5 ? 0.37 : Math.abs(x)), r * 0.325, 0]]; }))]);
}
let sg;
export function makeMystery() {
  sg ||= starGeo(0.24, 0.12, 0.03);
  const root = joint([0, 0, 0], mesh([[box(0.98, 0.98, 0.98, 0.13, 4), 0xffbe1a], ...[-1, 1].flatMap((x) => [-1, 1].map((y) => [sph(0.06, 8, 6), 0xd98200, [x * 0.35, y * 0.35, 0.48]]))]),
    mesh([[sg, 0xffffff, [0, 0, 0.49]]], glow, false));
  return root;
}
export const makeUsed = () => mesh([[box(0.96, 0.96, 0.96, 0.13, 4), 0x9c7650], ...[-1, 1].flatMap((x) => [-1, 1].map((y) => [sph(0.06, 8, 6), 0x6e4e30, [x * 0.35, y * 0.35, 0.47]]))]);

export function makePage() {
  const g = joint([0, 0, 0], mesh([[box(0.74, 0.96, 0.05, 0.02), 0xfff6d8], [box(0.84, 0.07, 0.08, 0.03), 0xffc42e, [0, 0.48, 0]], [box(0.84, 0.07, 0.08, 0.03), 0xffc42e, [0, -0.48, 0]],
    ...[-1, 1].flatMap((z) => [...[0, 1, 2, 3].map((i) => [box(i === 3 ? 0.3 : 0.5, 0.035, 0.012, 0.004), 0xa07a48, [i === 3 ? -0.1 : 0, 0.0 - i * 0.1, z * 0.028]]), [box(0.4, 0.22, 0.012, 0.004), 0x4aa8d8, [0, 0.24, z * 0.028]], [cone(0.09, 0.14, 4), 0x3f9a58, [0, 0.2, z * 0.034], [0, 0, 0], [1.4, 1, 0.1]]])]));
  const h = halo(0xffd860, 2.6, 0.55); h.position.z = -0.2; const root = joint([0, 0, 0], g, h);
  return { root, update(t) { g.rotation.y = Math.sin(t * 1.6) * 0.75; g.rotation.z = Math.sin(t * 1.1) * 0.08; g.position.y = Math.sin(t * 2.2) * 0.09; h.material.opacity = 0.45 + Math.sin(t * 3) * 0.12; } };
}

// One sign per power-up, used for the pickup, the shot and the mark beside Malik.
const boltGeo = () => { const s = new THREE.Shape(); [[0.1, 0.5], [-0.24, -0.04], [-0.02, -0.04], [-0.12, -0.5], [0.25, 0.1], [0.03, 0.1], [0.22, 0.5]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); g.translate(0, 0, -0.05); return g; };
const arcGeo = (R, d, bend) => { const s = new THREE.Shape(); s.absarc(0, 0, R, PI * 0.5, PI * 1.5, false); s.absarc(R * bend, 0, Math.hypot(R, R * bend), PI + Math.atan2(1, bend), PI - Math.atan2(1, bend), true); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 22 }); g.translate(R * 0.4, 0, -d / 2); return g; };
const SIGN = {
  comet: (k) => [[starGeo(0.4 * k, 0.2 * k, 0.12), 0xff8a1f], [starGeo(0.23 * k, 0.115 * k, 0.17), 0xfff0a0]],
  ember: (k) => [[sph(0.27 * k, 16, 12), 0xff4a12, [0, -0.1 * k, 0]], [cone(0.25 * k, 0.56 * k, 12), 0xff4a12, [0, 0.2 * k, 0]], [cone(0.13 * k, 0.4 * k, 10), 0xff7a1a, [0.21 * k, 0.1 * k, 0], [0, 0, -0.35]], [cone(0.12 * k, 0.34 * k, 10), 0xff7a1a, [-0.2 * k, 0.06 * k, 0], [0, 0, 0.4]], [sph(0.17 * k, 14, 10), 0xffe87a, [0, -0.13 * k, 0.15 * k]], [cone(0.12 * k, 0.28 * k, 10), 0xffe87a, [0, 0.06 * k, 0.15 * k]]],
  frost: (k) => [...[0, 1, 2].flatMap((i) => { const a = i * PI / 3; return [[box(0.09 * k, 0.94 * k, 0.09 * k, 0.03, 1), 0x9fecff, [0, 0, 0], [0, 0, a]], ...[-1, 1].flatMap((s) => [-1, 1].map((q) => [box(0.065 * k, 0.24 * k, 0.07 * k, 0.02, 1), 0xe8fcff, [-Math.sin(a) * s * 0.3 * k + Math.cos(a) * q * 0.08 * k, Math.cos(a) * s * 0.3 * k + Math.sin(a) * q * 0.08 * k, 0.01], [0, 0, a - q * s * 0.9]]))]; }), [cyl(0.13 * k, 0.13 * k, 0.12, 6), 0x3fc0ff, [0, 0, 0.02], [PI / 2, 0, 0]]],
  storm: (k) => [[boltGeo(), 0xa06cff, [0, 0, 0], [0, 0, 0], k], [boltGeo(), 0xfff6c8, [0, 0, 0.07], [0, 0, 0], k * 0.62]],
  gale: (k) => [0, 1, 2].map((i) => { const a = i * 2.094; return [arcGeo(0.27 * k, 0.07, 0.75), [0x2fd089, 0x7df0b6, 0xd6ffe6][i], [Math.cos(a) * 0.17 * k, Math.sin(a) * 0.17 * k, 0], [0, 0, a - PI / 2]]; }),
  moon: (k) => [[arcGeo(0.42 * k, 0.12, 0.62), 0xdfe8ff], [starGeo(0.12 * k, 0.055 * k, 0.05), 0xffe27a, [0.2 * k, 0.06 * k, 0.03]]],
};
const TINT = { comet: 0xff9030, ember: 0xff4a10, frost: 0x50c8ff, storm: 0x9a5cff, gale: 0x40e890, moon: 0x9fb4ff };
export const makeSign = (kind, k = 1) => mesh(SIGN[kind](k), glow, false);
export function makeItem(kind) {
  if (kind === 'heart') { const m = mesh([[heartGeo(0.62), 0xff3b5c]], shiny), h = halo(0xff6a80, 2, 0.6); h.position.set(0, 0.45, -0.2); return { root: joint([0, 0, 0], joint([0, 0.45, 0], m), h), update(t) { m.rotation.y = Math.sin(t * 2.5) * 0.7; m.scale.setScalar(1 + Math.sin(t * 7) * 0.06); } }; }
  // the sign floats inside a brass yo-yo rim, so weapons read as something for the yo-yo
  const m = makeSign(kind, 0.86), rim = mesh([[tor(0.56, 0.055, 6.2832, 44), 0xf2b63a], [tor(0.56, 0.055, 6.2832, 44), 0xf2b63a, [0, 0, -0.14]], ...[0, 1, 2, 3].map((i) => [sph(0.075, 10, 8), 0xfff0b8, [Math.cos(i * PI / 2 + 0.78) * 0.56, Math.sin(i * PI / 2 + 0.78) * 0.56, 0]])], shiny), disc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 36), new THREE.MeshBasicMaterial({ color: 0x1c1430, transparent: true, opacity: 0.72 })), h = halo(TINT[kind], 2.8, 0.75); disc.position.z = -0.12; h.position.z = -0.3;
  const body = joint([0, 0.55, 0], disc, h, rim, m); return { root: joint([0, 0, 0], body), update(t) { rim.rotation.z = t * 1.2; m.rotation.y = Math.sin(t * 2.4) * 0.5; m.scale.setScalar(1 + Math.sin(t * 6) * 0.07); body.position.y = 0.55 + Math.sin(t * 2.6) * 0.05; h.material.opacity = 0.65 + Math.sin(t * 5) * 0.15; } };
}

// A stone that gives way: cracks show, it shakes, then it drops.
export function makeCrumb([a, b, m]) {
  const s = mesh([[box(0.98, 0.42, 1.9, 0.09), a, [0, -0.21, 0]], [box(0.86, 0.12, 1.75, 0.05), b, [0, -0.43, 0]], [box(0.8, 0.02, 1.7, 0.01, 1), b, [0, 0.002, 0]], ...[[-0.24, 0.62, 0.5], [0.05, 0.2, -0.6], [0.2, -0.35, 0.4], [-0.1, -0.7, -0.5]].map(([x, z, q]) => [box(0.42, 0.012, 0.05, 0.004, 1), m, [x, 0.012, z], [0, q, 0]]), [box(0.05, 0.3, 0.02, 0.005, 1), m, [-0.15, -0.16, 0.95], [0, 0, 0.5]], [box(0.05, 0.24, 0.02, 0.005, 1), m, [0.05, -0.27, 0.95], [0, 0, -0.6]], [box(0.05, 0.2, 0.02, 0.005, 1), m, [0.26, -0.13, 0.95], [0, 0, 0.7]]]);
  return s;
}
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// Rising air, drawn as bright brush strokes.
export function makeWind(w, h) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, n: { value: w * 3.2 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float t,n; float h(float x){ return fract(sin(x*91.7)*4375.5); }
      void main(){ float a=0.; for(int i=0;i<2;i++){ float k=float(i), x=v.x*n+k*.5+sin(v.y*5.+t+k)*.18, c=floor(x), q=h(c+k*17.), y=fract(v.y*(1.1+q*.5)-t*(.8+q*.6)+q*7.); float d=abs(fract(x)-.5); a+=smoothstep(.2,.02,d/(.25+y))*smoothstep(0.,.55,y)*smoothstep(1.,.9,y)*step(.25,q); }
      float e=smoothstep(0.,.1,v.x)*smoothstep(1.,.9,v.x)*smoothstep(1.,.75,v.y)*smoothstep(0.,.08,v.y); gl_FragColor=vec4(mix(vec3(.5,.9,1.),vec3(1.),min(1.,a)),(a*.7+.2)*e); }` });
  const g = joint([0, 0, 0]); for (const z of [-0.9, 0.9]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(0, h / 2, z); m.renderOrder = 3; g.add(m); }
  return { root: g, update(t) { mat.uniforms.t.value = t; } };
}
// Floor vent with a burst of flame.
export function makeJet(h) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 }, a: { value: h / 1.5 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float t,k,a; void main(){ float x=v.x*2.-1., y=v.y/max(k,.001), q=v.y*a; float n=sin(q*5.-t*19.+sin(x*3.+t*6.))*.16+sin(q*9.-t*31.)*.08; float w=.72*pow(max(0.,1.-y),.45)*(.55+.45*smoothstep(0.,.12,y))+.02; float d=abs(x+n*min(1.,y*2.))/w; if(d>1.||y>1.) discard; vec3 c=d<.38?vec3(1.,.96,.7):d<.7?vec3(1.,.7,.18):vec3(1.,.32,.06); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  const f = joint([0, 0.1, 0]); for (const r of [0, PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, h), mat); m.position.y = h / 2; m.rotation.y = r; f.add(m); }
  const ember = mesh([[cyl(0.4, 0.4, 0.03, 20), 0xffa030, [0, 0.17, 0]]], glow, false), hl = halo(0xff7a20, 4, 0); hl.position.set(0, 0.6, 0.6); hl.scale.y = h * 1.3;
  const root = joint([0, 0, 0], mesh([[cyl(0.5, 0.62, 0.18, 20), 0x4a4e64, [0, 0.08, 0]], [tor(0.47, 0.07, 6.2832, 24), 0xd07840, [0, 0.18, 0], [PI / 2, 0, 0]], ...[-0.26, 0, 0.26].map((x) => [box(0.07, 0.05, 0.9 - Math.abs(x), 0.02, 1), 0x2a2c3c, [x, 0.2, 0]])]), ember, f, hl);
  let k = 0; return { root, update(s, t, dt) { const to = s === 2 ? 1 : s === 1 ? 0.1 : 0; k += (to - k) * (1 - Math.exp(-dt * (to > k ? 22 : 14))); f.visible = k > 0.03; mat.uniforms.t.value = t; mat.uniforms.k.value = k; hl.material.opacity = Math.min(0.7, k * 0.6 + (s === 1 ? 0.25 + Math.sin(t * 40) * 0.1 : 0)); hl.position.y = 0.4 + k * h * 0.4; ember.visible = s > 0; } };
}

const WAVE = { crypt: [0xff4a6a, 0xffe0e8], marsh: [0x7fd06a, 0xe8ffd0], caves: [0xa07aff, 0xe8dcff], ruins: [0xf0b84a, 0xfff2c8] };
const leafy = (c, tip) => [[cone(0.17, 0.8, 5), c, [0.26, 0, 0], [0, 0, -PI / 2], [1, 1, 0.35]], [cone(0.17, 0.62, 5), tip, [-0.22, 0, 0], [0, 0, PI / 2], [1, 1, 0.35]], [cyl(0.018, 0.018, 1.0, 6), 0xfff4d8, [0, 0, 0.03], [0, 0, PI / 2]]];
// update(shot, t) turns each one the way it flies.
export function makeShot(kind, theme) {
  const aim = (g, s) => { g.rotation.z = Math.atan2(s.vy, s.vx); }, wrap = (m, h, update) => ({ root: joint([0, 0, 0], ...(h ? [m, h] : [m])), update });
  if (kind === 'wave') { const [a, b] = WAVE[theme] || [0xff9a3a, 0xfff0c8], m = mesh([[tor(0.62, 0.13, PI * 0.86, 26), a, [-0.42, 0, 0], [0, 0, -PI * 0.43], [0.9, 1, 1]], [tor(0.64, 0.065, PI * 0.72, 26), b, [-0.42, 0, 0.09], [0, 0, -PI * 0.36], [0.9, 1, 1]]], glow, false); return wrap(m, halo(a, 2.4, 0.7), (s) => { m.scale.x = Math.sign(s.vx); }); }
  if (kind === 'comet') { const m = makeSign('comet', 0.85), tail = mesh([[cone(0.2, 1.3, 10), 0xffb030, [-0.75, 0, -0.05], [0, 0, PI / 2], [1, 1, 0.4]], [cone(0.1, 0.9, 10), 0xfff0a0, [-0.55, 0, 0.0], [0, 0, PI / 2], [1, 1, 0.4]]], glow, false), g = joint([0, 0, 0], tail); return { root: joint([0, 0, 0], g, m, halo(0xffa030, 2, 0.9)), update(s, t) { aim(g, s); m.rotation.z = t * 14; } }; }
  if (kind === 'ember') { const m = mesh([[sph(0.27, 16, 12), 0xff5a14], [sph(0.18, 14, 10), 0xfff0a0, [0.06, 0, 0.16]], [cone(0.22, 0.75, 10), 0xff5a14, [-0.36, 0, 0], [0, 0, PI / 2]], [cone(0.1, 0.45, 8), 0xffb030, [-0.3, 0.16, 0.05], [0, 0, PI / 2 - 0.3]], [cone(0.1, 0.4, 8), 0xffb030, [-0.28, -0.16, 0.05], [0, 0, PI / 2 + 0.3]]], glow, false), g = joint([0, 0, 0], m); return wrap(g, halo(0xff5a10, 2.2, 0.95), (s, t) => { aim(g, s); m.scale.y = 1 + Math.sin(t * 40) * 0.12; }); }
  if (kind === 'frost') { const m = mesh([[cone(0.17, 0.62, 6), 0xbff4ff, [0.24, 0, 0], [0, 0, -PI / 2]], [cone(0.17, 0.42, 6), 0x6fd8ff, [-0.27, 0, 0], [0, 0, PI / 2]], ...[-1, 1].map((q) => [cone(0.09, 0.42, 6), 0xe8fcff, [-0.12, q * 0.2, 0.03], [0, 0, -PI / 2 + q * 0.5]])], glow, false), g = joint([0, 0, 0], m); return wrap(g, halo(0x50c8ff, 1.9, 0.85), (s, t) => { aim(g, s); m.rotation.x = t * 12; }); }
  if (kind === 'storm') { const zig = (y, q, c, w) => [...Array(7)].map((_, i) => { const x0 = 0.55 - i * 0.36, y0 = (i % 2 ? 1 : -1) * y; return [box(0.44, w, 0.08, 0.02, 1), c, [x0 - 0.18, 0, q], [0, 0, Math.atan2(2 * y0, 0.36)]]; }), m = mesh([...zig(0.12, 0, 0xa06cff, 0.17), ...zig(0.12, 0.05, 0xfff8d8, 0.07), [cone(0.2, 0.5, 6), 0xfff8d8, [0.78, 0, 0.03], [0, 0, -PI / 2]]], glow, false), g = joint([0, 0, 0], m); return wrap(g, halo(0x9a5cff, 3, 0.95), (s, t) => { aim(g, s); m.scale.y = Math.sin(t * 60) > 0 ? 1.15 : -1.15; }); }
  if (kind === 'gale') { const m = mesh([[arcGeo(0.5, 0.05, 0.9), 0x4fe89a, [0, 0, 0], [0, 0, PI]], [arcGeo(0.4, 0.07, 1.3), 0xe4fff0, [0.1, 0, 0], [0, 0, PI]]], glow, false), g = joint([0, 0, 0], m); return wrap(g, halo(0x40e890, 1.8, 0.6), (s, t) => { aim(g, s); m.rotation.x = Math.sin(t * 22) * 0.7; }); }
  if (kind === 'moon') { const m = makeSign('moon', 0.78); return wrap(m, halo(0x9fb4ff, 2.3, 0.95), (s, t) => { m.rotation.z = t * 7; }); }
  if (kind === 'acorn') { const m = mesh([[sph(0.3, 18, 14), 0xc98a3a, [0, -0.06, 0], [0, 0, 0], [1, 1.2, 1]], [dome(0.34, PI * 0.5), 0x6e4a2a, [0, 0.08, 0], [0, 0, 0], [1, 0.75, 1]], [cap(0.045, 0.16, 8), 0x6e4a2a, [0, 0.38, 0]], [cone(0.07, 0.16, 8), 0x6e4a2a, [0, -0.44, 0], [PI, 0, 0]]]); return wrap(m, null, (s, t) => { m.rotation.z = -Math.sign(s.vx) * t * 8; }); }
  if (kind === 'bubble') { const b = new THREE.Mesh(sph(0.46, 26, 18), new THREE.MeshStandardMaterial({ color: 0x9ff08a, transparent: true, opacity: 0.42, roughness: 0.05, emissive: 0x3f8a3a, emissiveIntensity: 0.5, depthWrite: false })), m = joint([0, 0, 0], b, mesh([[sph(0.09, 10, 8), 0xffffff, [-0.17, 0.2, 0.33]], [sph(0.045, 8, 6), 0xffffff, [-0.02, 0.28, 0.34]], [tor(0.45, 0.022, 6.2832, 40), 0xdcffc8]], glow, false)); return wrap(m, null, (s, t) => { m.scale.set(1 + Math.sin(t * 6 + s.id) * 0.07, 1 - Math.sin(t * 6 + s.id) * 0.07, 1); }); }
  if (kind === 'web') { const l = []; for (let i = 0; i < 8; i++) l.push([cyl(0.016, 0.016, 0.9, 5), 0xffffff, [0, 0, 0], [0, 0, i * PI / 8]]); for (const r of [0.16, 0.29, 0.42]) l.push([tor(r, 0.017, 6.2832, 8), 0xe9e2ff]); const m = mesh(l, glow, false); return wrap(m, halo(0xc8b0ff, 1.4, 0.45), (s, t) => { m.rotation.z = t * 5; }); }
  if (kind === 'feather') { const m = mesh(leafy(0x5f9ad8, 0x2f5a9c)), g = joint([0, 0, 0], m); return wrap(g, halo(0x9fd0ff, 1.1, 0.4), (s, t) => { aim(g, s); m.rotation.x = Math.sin(t * 18) * 0.5; }); }
  if (kind === 'snow') { const m = mesh([[sph(0.47, 18, 14), 0xf4f9ff], ...[0, 1, 2, 3, 4].map((i) => [sph(0.17, 10, 8), 0xdfeaf8, [Math.cos(i * 1.3) * 0.36, Math.sin(i * 2.1) * 0.34, 0.22]])]); return wrap(m, null, (s, t) => { m.rotation.z = -Math.sign(s.vx) * t * 7; }); }
  if (kind === 'bone') { const m = mesh([[cap(0.055, 0.42, 10), 0xfaf0d6, [0, 0, 0], [0, 0, PI / 2]], ...[-1, 1].flatMap((q) => [-1, 1].map((v) => [sph(0.085, 12, 9), 0xfaf0d6, [q * 0.24, v * 0.06, 0]]))]); return wrap(m, null, (s, t) => { m.rotation.z = -Math.sign(s.vx) * t * 16; }); }
  if (kind === 'seed') { const m = mesh([[sph(0.2, 14, 10), 0xc23a78, [0, 0, 0], [0, 0, 0], [1.25, 0.9, 0.9]], ...[0, 1, 2, 3, 4, 5].map((i) => [cone(0.05, 0.2, 7), 0xfff0c8, [Math.cos(i * 1.047) * 0.24, Math.sin(i * 1.047) * 0.2, 0], [0, 0, i * 1.047 - PI / 2]])]); return wrap(m, null, (s, t) => { m.rotation.z = -Math.sign(s.vx) * t * 11; }); }
  if (kind === 'quake') { const m = mesh([[tor(0.34, 0.09, PI, 18), 0xffd9a0, [0, -0.2, 0], [0, 0, 0], [0.75, 1.5, 1]], [tor(0.2, 0.07, PI, 16), 0xffffff, [0, -0.2, 0.06], [0, 0, 0], [0.75, 1.5, 1]]], glow, false); return wrap(m, halo(0xffc070, 1.5, 0.5), (s, t) => { const k = Math.min(1, s.life / 0.2); m.scale.set(1, k * (0.9 + Math.sin(t * 50) * 0.15), 1); }); }
  if (kind === 'icicle') { const m = mesh([[cone(0.27, 1.5, 7), 0xbfeeff, [0, 0.35, 0], [PI, 0, 0]], [cone(0.13, 0.9, 7), 0xeafbff, [0.18, 0.62, 0.05], [PI, 0, 0]], [cone(0.12, 0.7, 7), 0xeafbff, [-0.2, 0.72, 0.03], [PI, 0, 0]]], shiny); return wrap(m, halo(0x8fdcff, 1.5, 0.35), (s, t) => { m.position.x = s.wait > 0 ? Math.sin(t * 60) * 0.05 : 0; }); }
  const m = mesh([[sph(0.24, 14, 10), 0xfff0a0], [sph(0.31, 14, 10), 0xff6a18, [0, 0, -0.3]]], glow, false); return wrap(m, halo(0xff5a10, 1.9, 0.95));
}
// Trouble under the floor: a glowing crack first, then whatever comes up through it.
export function makeHazard(kind, w, h) {
  const root = kind === 'root', c = root ? 0xffd04a : 0xff7a1c, seam = mesh([[box(w * 2.1, 0.03, 0.1, 0.01, 1), c, [0, 0.03, 0.2], [0, 0.35, 0]], [box(w * 1.6, 0.03, 0.09, 0.01, 1), c, [0.1, 0.03, 0.55], [0, -0.5, 0]], [box(w * 1.7, 0.03, 0.09, 0.01, 1), c, [-0.08, 0.03, -0.25], [0, -0.3, 0]]], glow, false), hl = halo(c, w * 6, 0); hl.position.set(0, 0.25, 0.4);
  const up = root ? mesh([[0, 0, 1, 0], [-0.24, 0.12, 0.66, 0.28], [0.25, 0.1, 0.74, -0.25], [0.05, -0.25, 0.5, -0.1]].flatMap(([x, z, k, r]) => [[cone(0.17, h * k, 9), 0x7a5234, [x, h * k / 2, z], [0, 0, r]], [cone(0.07, 0.3 * k, 6), 0x9ad04a, [x + 0.14 * k - r * h * k * 0.5, h * k * 0.45, z + 0.06], [0, 0, -1]]])) : mesh([[cone(w, h, 9), 0xff6a18, [0, h / 2, 0]], [cone(w * 0.55, h * 0.75, 9), 0xfff0a0, [0, h * 0.36, 0.25]]], glow, false);
  const chips = mesh([-0.8, -0.45, 0.4, 0.75, 0.05].map((x, i) => [box(0.2, 0.16, 0.2, 0.04, 1), root ? 0x5a3a28 : 0x3a2c38, [x * w * 1.4, 0.05, 0.3 - (i % 2) * 0.5], [i, i * 2, i]]));
  return { root: joint([0, 0, 0], seam, hl, up, chips), update(s, t) { const k = Math.min(1, s.t / s.warn), out = s.t - s.warn, r = out < 0 ? 0 : Math.min(1, out / 0.09) * Math.min(1, Math.max(0, (s.warn + s.hold + 0.3 - s.t) / 0.25)); seam.scale.setScalar(0.3 + k * 0.7); seam.position.x = Math.sin(t * 55) * 0.03 * k; hl.material.opacity = (out < 0 ? k * 0.75 : r * 0.8) * (0.8 + Math.sin(t * 30) * 0.2); up.visible = r > 0.01; up.scale.set(1, Math.max(0.01, r), 1); chips.position.y = out < 0 ? Math.abs(Math.sin(t * 28)) * 0.09 * k : 0.05; } };
}
// A block of ice around a frozen creature.
export function makeIce(w, h) {
  const g = new THREE.BoxGeometry(w * 2 + 0.45, h + 0.3, w * 2 + 0.35, 2, 2, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = Math.sin(P.getX(i) * 9 + P.getY(i) * 7 + P.getZ(i) * 5) * 0.07; P.setXYZ(i, P.getX(i) + k, P.getY(i) + k * 0.6, P.getZ(i) - k); } const f = g.toNonIndexed(); f.computeVertexNormals(); g.dispose();
  const m = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.36, roughness: 0.08, emissive: 0x2f9ad8, emissiveIntensity: 0.3, depthWrite: false })); m.position.y = h / 2; m.renderOrder = 5; const hl = halo(0x7fdcff, h * 2.2, 0.35); hl.position.y = h / 2; return joint([0, 0, 0], m, hl);
}

export function makeLantern() {
  const flame = mesh([[sph(0.13, 12, 10), 0xffe88a, [0, 0, 0], [0, 0, 0], [1, 1.35, 1]]], glow, false), h = halo(0xffb84a, 4.2, 0), glass = new THREE.Mesh(cyl(0.2, 0.17, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0xbfd6e6, transparent: true, opacity: 0.35, roughness: 0.1 }));
  const lamp = joint([0.42, 2.0, 0], mesh([[cone(0.27, 0.2, 8), 0x3a3550, [0, 0.3, 0]], [cyl(0.2, 0.24, 0.08, 8), 0x3a3550, [0, -0.24, 0]], [tor(0.07, 0.02), 0x3a3550, [0, 0.45, 0]], ...[0, 1, 2, 3].map((i) => [cyl(0.018, 0.018, 0.42, 6), 0x3a3550, [Math.cos(i * PI / 2 + 0.78) * 0.2, 0, Math.sin(i * PI / 2 + 0.78) * 0.2]])]), glass, flame, h);
  const root = joint([0, 0, 0], mesh([[cyl(0.07, 0.1, 2.6, 10), 0x6a4a34, [0, 1.3, 0]], [cap(0.045, 0.5, 8), 0x6a4a34, [0.22, 2.55, 0], [0, 0, PI / 2]], [cyl(0.25, 0.32, 0.18, 10), 0x8a8494, [0, 0.08, 0]], [sph(0.1, 10, 8), 0xf2c14e, [0, 2.65, 0]]]), lamp);
  root.position.z = -0.9; let k = 0;
  return { root, update(c, t, dt) { k += ((c.lit ? 1 : 0) - k) * (1 - Math.exp(-dt * 6)); flame.visible = k > 0.02; flame.scale.setScalar(k * (1 + Math.sin(t * 15) * 0.07)); h.material.opacity = k * (0.65 + Math.sin(t * 9) * 0.06); lamp.rotation.z = Math.sin(t * 1.7) * 0.06 + (c.lit ? Math.sin(t * 13) * 0.3 * (1 - k) : 0); } };
}

export function makeSpring(c) {
  const top = joint([0, 0.32, 0], mesh([[dome(0.72, PI * 0.5), c, [0, 0, 0], [0, 0, 0], [1, 0.68, 1]], [cyl(0.71, 0.5, 0.09, 24), 0xffe9c8, [0, -0.03, 0]], ...[[0, 0.47, 0.12, 0.15], [0.42, 0.27, 0.3, 0.12], [-0.4, 0.3, 0.3, 0.13], [0.05, 0.22, 0.62, 0.11], [0.5, 0.18, -0.2, 0.1]].map(([x, y, z, r]) => [sph(r, 12, 8), 0xfff8ea, [x, y, z], [0, 0, 0], [1, 0.55, 0.9]])]));
  const root = joint([0, 0, 0], mesh([[cyl(0.25, 0.33, 0.36, 16), 0xffeccd, [0, 0.16, 0]]]), top);
  return { root, update(s) { const q = Math.exp(-s.t * 5) * Math.cos(s.t * 28) * 0.45; top.scale.set(1 + q * 0.4, 1 - q, 1 + q * 0.4); } };
}

export function makePortal() {
  const leaf = (s) => { const g = joint([0, 0, 0], mesh([[box(1.75, 2.75, 0.14, 0.06), 0x2a1838, [s * 0.9, 1.55, -0.08]], [box(1.6, 2.55, 0.16, 0.04), 0xcdb386, [s * 0.84, 1.55, 0.05]], ...[0, 1, 2, 3].map((i) => [box(0.34, 0.34, 0.2, 0.03), 0xd9a038, [s * (i % 2 ? 0.2 : 1.63), i < 2 ? 2.78 : 0.32, -0.07]])]), mesh([[tor(0.52, 0.022, 6.2832, 48), 0x8a3cff, [s * 0.86, 1.72, 0.135]], [tor(0.4, 0.012, 6.2832, 44), 0xb98aff, [s * 0.86, 1.72, 0.135]], ...[0, 1, 2].map((i) => [box(0.7, 0.022, 0.012, 0.004), 0xb98aff, [s * 0.86, 1.72, 0.135], [0, 0, i * 1.047 + 0.52]]), ...[...Array(24)].map((_, i) => [box(0.05 + (i * 7 % 3) * 0.018, 0.05, 0.012, 0.004), 0x8a5cff, [s * 0.86 - 0.49 + (i % 8) * 0.14, i < 8 ? 2.52 : i < 16 ? 0.84 : 0.66, 0.135], [0, 0, (i * 5 % 4) * 0.4]])], glow, false)); g.rotation.y = -s * 0.32; return g; };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t,k; void main(){ float r=length(v*vec2(1.,.92)); float a=atan(v.y,v.x);
      float s=.5+.5*sin(a*3.+r*9.-t*4.); float s2=.5+.5*sin(a*5.-r*14.+t*5.);
      vec3 c=mix(vec3(.25,.55,1.),vec3(1.,.55,.95),s); c=mix(c,vec3(1.,.95,.6),s2*s*.7+smoothstep(.45,0.,r)*.9);
      gl_FragColor=vec4(c*1.25,k*smoothstep(1.,.72,r)); 
      #include <colorspace_fragment>
    }` });
  const swirl = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.9), mat); swirl.position.set(0, 1.6, 0.72);
  const h = halo(0xffd0ff, 7, 0); h.position.set(0, 1.6, 0.1);
  const root = joint([0, 0, 0], leaf(1), leaf(-1), swirl, h); root.position.z = -0.9; let k = 0;
  return { root, update(open, t, dt) { k += ((open ? 1 : 0) - k) * (1 - Math.exp(-dt * 2.5)); mat.uniforms.t.value = t; mat.uniforms.k.value = k; swirl.scale.setScalar(0.4 + k * 0.6); h.material.opacity = k * (0.5 + Math.sin(t * 3) * 0.08); } };
}
