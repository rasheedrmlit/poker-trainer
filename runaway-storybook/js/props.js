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

export function makeBrick(theme) {
  const [a, b, m] = theme === 'caves' ? [0x6a78c8, 0x5463b4, 0x3a4588] : theme === 'keep' ? [0xa8768a, 0x926078, 0x5a3a50] : [0xe8804e, 0xd96c3c, 0xa84a28];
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

export function makeItem(kind) {
  const m = kind === 'heart' ? mesh([[heartGeo(0.62), 0xff3b5c]], shiny) : mesh([[starGeo(0.3, 0.15, 0.1), 0xff7a1f], [starGeo(0.17, 0.085, 0.14), 0xfff0a0]], glow);
  const h = halo(kind === 'heart' ? 0xff6a80 : 0xff9030, 2, 0.6), root = joint([0, 0, 0], joint([0, 0.45, 0], m), h); h.position.set(0, 0.45, -0.2);
  return { root, update(t) { m.rotation.y = Math.sin(t * 2.5) * 0.7; if (kind !== 'heart') m.rotation.z = t * 2; const k = 1 + Math.sin(t * 7) * 0.06; m.scale.setScalar(k); } };
}

export function makeShot(kind) {
  const f = kind === 'fire', root = joint([0, 0, 0], mesh([[sph(f ? 0.24 : 0.17, 14, 10), f ? 0xfff0a0 : 0xffffff], [sph(f ? 0.31 : 0.0001, 14, 10), 0xff6a18, [0, 0, -0.3]]], glow, false), halo(f ? 0xff5a10 : 0xffb030, f ? 1.9 : 1.6, 0.95));
  return { root };
}

export function makeLantern() {
  const flame = mesh([[sph(0.13, 12, 10), 0xffe88a, [0, 0, 0], [0, 0, 0], [1, 1.35, 1]]], glow, false), h = halo(0xffb84a, 4.2, 0), glass = new THREE.Mesh(cyl(0.2, 0.17, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0xbfd6e6, transparent: true, opacity: 0.35, roughness: 0.1 }));
  const lamp = joint([0.42, 2.0, 0], mesh([[cone(0.27, 0.2, 8), 0x3a3550, [0, 0.3, 0]], [cyl(0.2, 0.24, 0.08, 8), 0x3a3550, [0, -0.24, 0]], [tor(0.07, 0.02), 0x3a3550, [0, 0.45, 0]], ...[0, 1, 2, 3].map((i) => [cyl(0.018, 0.018, 0.42, 6), 0x3a3550, [Math.cos(i * PI / 2 + 0.78) * 0.2, 0, Math.sin(i * PI / 2 + 0.78) * 0.2]])]), glass, flame, h);
  const root = joint([0, 0, 0], mesh([[cyl(0.07, 0.1, 2.6, 10), 0x6a4a34, [0, 1.3, 0]], [cap(0.045, 0.5, 8), 0x6a4a34, [0.22, 2.55, 0], [0, 0, PI / 2]], [cyl(0.25, 0.32, 0.18, 10), 0x8a8494, [0, 0.08, 0]], [sph(0.1, 10, 8), 0xf2c14e, [0, 2.65, 0]]]), lamp);
  root.position.z = -0.9; let k = 0;
  return { root, update(c, t, dt) { k += ((c.lit ? 1 : 0) - k) * (1 - Math.exp(-dt * 6)); flame.visible = k > 0.02; flame.scale.setScalar(k * (1 + Math.sin(t * 15) * 0.07)); h.material.opacity = k * (0.65 + Math.sin(t * 9) * 0.06); lamp.rotation.z = Math.sin(t * 1.7) * 0.06 + (c.lit ? Math.sin(t * 13) * 0.3 * (1 - k) : 0); } };
}

export function makeSpring(theme) {
  const c = theme === 'woods' ? 0xe8403a : theme === 'caves' ? 0x26c9c0 : 0xb04ad0;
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
