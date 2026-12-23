// Sculpting kit: shapes are merged into one vertex-coloured mesh per joint,
// so a full character costs only a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

export const sph = (r, a = 22, b = 16) => new THREE.SphereGeometry(r, a, b);
export const dome = (r, theta) => new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, theta);
export const box = (w, h, d, r = 0.04, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cap = (r, l, s = 14) => new THREE.CapsuleGeometry(r, l, 5, s);
export const cone = (r, h, s = 16) => new THREE.ConeGeometry(r, h, s);
export const cyl = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
export const tor = (r, t, arc = Math.PI * 2, s = 24) => new THREE.TorusGeometry(r, t, 8, s, arc);
export const ico = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);

// Soft light catching the edges of every shape, which lifts figures off the background.
export function addRim(m, strength = 0.5, tint = 0xffe9c8) {
  m.onBeforeCompile = (s) => {
    s.uniforms.rimK = { value: strength }; s.uniforms.rimC = { value: new THREE.Color(tint) };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float rimK; uniform vec3 rimC;')
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
        outgoingLight += rimC * rim * rimK * (0.35 + 0.65 * saturate(normal.y + 0.4)) * (0.35 + diffuseColor.rgb);
        #include <opaque_fragment>`);
  };
  return m;
}
const ramp = (() => { // light falls in clean steps
  const d = new Uint8Array(64); for (let i = 0; i < 64; i++) { const x = i / 63, s = (a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; d[i] = 95 + s(0.5, 0.56) * 100 + s(0.8, 0.86) * 60; }
  const t = new THREE.DataTexture(d, 64, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
export const cel = (o = {}, rim = 0.35, tint) => addRim(new THREE.MeshToonMaterial({ gradientMap: ramp, ...o }), rim, tint);
export const clay = cel({ vertexColors: true });
export const shiny = addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 }), 0.5);
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), C = new THREE.Color();
export function merge(parts) {
  const out = parts.map(([geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    M.compose(new THREE.Vector3(...pos), Q.setFromEuler(EU.set(...rot)), new THREE.Vector3(...s));
    g.applyMatrix4(M);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    C.set(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = C.r; arr[i * 3 + 1] = C.g; arr[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.clearGroups();
    return g;
  });
  return mergeGeometries(out);
}
export function mesh(parts, mat = clay, shadow = true) {
  const m = new THREE.Mesh(merge(parts), mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}
// A joint: a pivot group holding meshes and child joints.
export function joint(pos, ...kids) {
  const g = new THREE.Group(); g.position.set(...pos); if (kids.length) g.add(...kids); return g;
}
export function rng(seed) { let s = seed; return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; }

let glowTex;
export function halo(color, size, opacity = 0.6) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)');
    r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size); return s;
}
