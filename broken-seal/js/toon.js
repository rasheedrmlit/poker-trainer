// Anime rendering: two-tone cel light, ink outline, rim light, drawn faces.
import * as THREE from 'three';

export const light = { sunDir: { value: new THREE.Vector3(-0.45, 0.72, 0.62).normalize() }, sunCol: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.62, 0.55, 0.78) }, rimCol: { value: new THREE.Color(1, 0.95, 0.85) }, px: { value: 1 / 360 } };
export function setMood(m) { light.sunCol.value.setRGB(...m.sun); light.shade.value.setRGB(...m.shade); light.rimCol.value.setRGB(...m.rim); }

const VERT = `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute float kind; varying vec3 vN, vV, vC; varying float vK; varying vec3 vO; uniform float ink, px;
#ifdef FACE
varying vec2 vUv;
#endif
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * objectNormal); vV = normalize(cameraPosition - w.xyz); vO = position;
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #ifdef INK
    vec2 d = normalize((projectionMatrix * viewMatrix * vec4(vN, 0.)).xy + 1e-5); float k = clamp(ink * projectionMatrix[1][1] / gl_Position.w, px * 1.1, px * 3.4); if (kind == 2.) k *= .72;
    gl_Position.xy += d * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.) * k * gl_Position.w; gl_Position.z += (kind == 2. ? .0016 : .0011) * gl_Position.w;
  #endif
  #ifdef FACE
    vUv = uv; vC = vec3(1.); vK = 1.; gl_Position.z -= .0002 * gl_Position.w;
  #else
    vC = color; vK = kind;
  #endif
  #include <fog_vertex>
}`;
const FRAG = `
#include <common>
#include <fog_pars_fragment>
uniform vec3 sunDir, sunCol, shade, rimCol, tint; uniform float flash, alpha; varying vec3 vN, vV, vC, vO; varying float vK;
#ifdef FACE
uniform sampler2D map; varying vec2 vUv;
#endif
void main(){
  vec3 c = vC; float a = alpha;
  #ifdef FACE
    vec4 t = texture2D(map, vUv); if (t.a < .02) discard; c = t.rgb; a *= t.a;
  #endif
  #ifdef INK
    c = c * c * .16 + vec3(.012, .006, .022); c = mix(c, vec3(1.), flash);
  #else
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(vV), H = normalize(sunDir + V); float nl = dot(N, sunDir), k = floor(vK + .5);
    float lit = smoothstep(-.03, .05, nl + (k == 1. ? .16 : .02)), deep = smoothstep(-.62, -.52, nl);
    #ifdef FACE
      lit = mix(lit, 1., .45);
    #endif
    vec3 sh = k == 1. ? mix(shade, vec3(.78, .52, .52), .5) : shade; vec3 b = c * tint;
    vec3 o = mix(b * sh * mix(.72, 1., deep), b * sunCol, lit);
    float nh = dot(N, H);
    #ifndef FACE
    if (k == 2.) { float s = nh + sin(vO.x * 95. + vO.z * 70.) * .035; o += (b * 1.1 + vec3(.05, .045, .08)) * smoothstep(.85, .88, s) * (1. - smoothstep(.94, .965, s)) * lit; }
    if (k == 3.) { o = mix(o, o * 1.7 + .12, smoothstep(.72, .76, nh)); o = mix(o, vec3(1.), smoothstep(.95, .965, nh) * .85); o *= mix(.8, 1.1, smoothstep(-.1, .1, N.y)); }
    if (k == 5.) { o = mix(o, vec3(1.), smoothstep(.987, .99, nh) * .85); }
    #endif
    float f = 1. - abs(dot(N, V)); float rim = smoothstep(.66, .74, f) * smoothstep(-.25, .35, N.y * .6 + abs(N.x) * .5) ;
    #ifndef FACE
    o += rimCol * (b * .85 + .1) * rim * .75;
    #endif
    if (k == 4.) o = c * 1.35;
    c = mix(o, vec3(1.), flash);
  #endif
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// The same sculpt in other colours: { from: to } hex pairs.
const dyed = new Map();
export function dye(d, swap) { const k = d.n + JSON.stringify(swap); if (!dyed.has(k)) dyed.set(k, { ...d, swap }); return dyed.get(k); }
export function toon({ ink = 0, face = null, alpha = 1, side, tint = 0xffffff } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: true, vertexColors: !face, transparent: !!face || alpha < 1, depthWrite: !face, side: side ?? (ink ? THREE.BackSide : THREE.FrontSide), defines: { ...(ink ? { INK: 1 } : {}), ...(face ? { FACE: 1 } : {}) },
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ink: { value: ink }, flash: { value: 0 }, alpha: { value: alpha }, tint: { value: new THREE.Color(tint) }, map: { value: face } } });
  Object.assign(m.uniforms, light); return m;
}

const bytes = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const geos = new Map();
function geometry(d) {
  if (geos.has(d)) return geos.get(d);
  const g = new THREE.BufferGeometry(), q = bytes(d.pos, Uint16Array), p = new Float32Array(q.length), C = new THREE.Color(), cb = bytes(d.col, Uint8Array).slice(), c = new Float32Array(cb.length);
  if (d.swap) for (let i = 0; i < cb.length; i += 3) { const n = d.swap[cb[i] << 16 | cb[i + 1] << 8 | cb[i + 2]]; if (n !== undefined) { cb[i] = n >> 16; cb[i + 1] = n >> 8 & 255; cb[i + 2] = n & 255; } }
  for (let i = 0; i < q.length; i++) p[i] = d.lo[i % 3] + q[i] / 65535 * (d.hi[i % 3] - d.lo[i % 3]); for (let i = 0; i < cb.length; i += 3) { C.setRGB(cb[i] / 255, cb[i + 1] / 255, cb[i + 2] / 255, THREE.SRGBColorSpace); c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(bytes(d.nor, Int8Array), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('kind', new THREE.BufferAttribute(bytes(d.kind, Uint8Array), 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bytes(d.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bytes(d.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(bytes(d.idx, d.wide ? Uint32Array : Uint16Array), 1));
  let f = null; if (d.face) { const { nx, ny, p: fp } = d.face; f = new THREE.PlaneGeometry(1, 1, nx, ny); const a = f.attributes.position; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) a.setXYZ(i + (ny - j) * (nx + 1), ...fp.slice((i + j * (nx + 1)) * 3, (i + j * (nx + 1)) * 3 + 3)); f.computeVertexNormals(); f.userData.shared = true; }
  g.userData.shared = true; const o = { g, f }; geos.set(d, o); return o;
}
// Builds a posable figure from baked data. Bones rest at zero rotation.
export function figure(d, { ink = 0.011, alpha = 1, faceTex } = {}) {
  const { g, f } = geometry(d), bones = {}, list = d.bones.map((b) => { const o = new THREE.Bone(); o.name = b.n; bones[b.n] = o; return o; }), wq = {}, root = new THREE.Group(), v = new THREE.Vector3();
  d.bones.forEach((b, i) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.rx || 0, 0, b.r || 0)); if (b.par) { const P = d.bones.find((x) => x.n === b.par), pq = wq[b.par]; q.premultiply(pq); if (!b.r && !b.rx) q.copy(pq); wq[b.n] = q; const inv = pq.clone().invert(); list[i].position.copy(v.set(b.p[0] - P.p[0], b.p[1] - P.p[1], b.p[2] - P.p[2]).applyQuaternion(inv)); list[i].quaternion.copy(inv.multiply(q)); bones[b.par].add(list[i]); } else { wq[b.n] = q; list[i].position.set(...b.p); root.add(list[i]); } });
  root.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), mat = toon({ alpha }), line = toon({ ink }), body = new THREE.SkinnedMesh(g, mat), out = new THREE.SkinnedMesh(g, line);
  for (const m of [body, out]) { m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; root.add(m); } body.castShadow = true; if (alpha < 1) { body.renderOrder = 2; }
  let face = null; if (f && faceTex) { face = new THREE.Mesh(f, toon({ face: faceTex })); face.renderOrder = 3; const h = d.bones.find((b) => b.n === d.face.bone); face.position.set(-h.p[0], -h.p[1], -h.p[2]); bones[d.face.bone].add(face); }
  const rest = {}; for (const [n, b] of Object.entries(bones)) { b.rotation.set(0, 0, 0); rest[n] = b.position.clone(); }
  const mats = [mat, line, ...(face ? [face.material] : [])];
  return { root, bones, rest, body, out, face, mat, line, fade(k) { for (const m of mats) { m.uniforms.alpha.value = k; m.transparent = k < 1 || !!face && m === face.material; m.depthWrite = k > 0.6 && m !== face?.material; } body.castShadow = k > 0.6; }, flash(k) { for (const m of mats) m.uniforms.flash.value = k; }, dispose() { mats.forEach((m) => m.dispose()); sk.dispose(); } };
}
export const ease = (o, k, v, a) => { o[k] += (v - o[k]) * a; };

// Cloth strip with simple rope physics, for scarves and capes.
export class Ribbon {
  constructor({ n = 12, len = 1, w = 0.07, th = 0.012, color = 0xffffff, taper = 0.6 }) {
    Object.assign(this, { n, seg: len / n, w, th, taper, p: [], q: [] }); this.S = 8; const V = (n + 1) * this.S, g = this.g = new THREE.BufferGeometry(), C = new THREE.Color(color), idx = [];
    for (let i = 0; i <= n; i++) { this.p.push(new THREE.Vector3()); this.q.push(new THREE.Vector3()); } const col = new Float32Array(V * 3); for (let i = 0; i < V; i++) C.toArray(col, i * 3);
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(V), 1));
    for (let i = 0; i < n; i++) for (let k = 0; k < this.S; k++) { const a = i * this.S + k, b = i * this.S + (k + 1) % this.S; idx.push(a, a + this.S, b, b, a + this.S, b + this.S); } g.setIndex(idx);
    this.root = new THREE.Group(); this.mat = toon({ side: THREE.DoubleSide }); this.line = toon({ ink: 0.011 }); for (const m of [this.mat, this.line]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.root.add(o); } this.root.children[0].castShadow = true; this.fresh = true;
  }
  update(anchor, wind, dt, t, side = new THREE.Vector3(0, 0.35, 1), ph = 0, back = 0) {
    const { p, q, n, seg, S } = this, d = Math.min(dt, 1 / 30), v = this.v ||= new THREE.Vector3(), T = this.T ||= new THREE.Vector3(), N = this.N ||= new THREE.Vector3(), W = this.W ||= new THREE.Vector3();
    if (this.fresh || p[0].distanceTo(anchor) > 2) { p.forEach((a, i) => { a.copy(anchor).addScaledVector(wind, 0.004 * i); a.y -= i * seg * 0.6; q[i].copy(a); }); this.fresh = false; }
    p[0].copy(anchor); const drag = Math.exp(-d * (back ? 7 : 3.5));
    for (let i = 1; i <= n; i++) { const k = i / n; v.subVectors(p[i], q[i]).multiplyScalar(drag); q[i].copy(p[i]); p[i].add(v); p[i].x += (wind.x + Math.sin(t * 3 + i * 0.5 + ph) * 1.2) * d * d; p[i].y += (wind.y - 5 + Math.sin(t * 9 - i * 0.85 + ph) * (3 + Math.abs(wind.x) * 0.4) * k) * d * d; p[i].z += (wind.z + Math.cos(t * 6 - i * 0.7 + ph) * 3 * k) * d * d; }
    for (let r = 0; r < 5; r++) for (let i = 1; i <= n; i++) { v.subVectors(p[i], p[i - 1]); const l = v.length() || 1, e = (l - seg) / l; if (i === 1) p[i].addScaledVector(v, -e); else { p[i].addScaledVector(v, -e * 0.5); p[i - 1].addScaledVector(v, e * 0.5); } } p[0].copy(anchor);
    // cloth tied at the neck stays behind the wearer and never climbs over the head
    if (back) for (let i = 1; i <= n; i++) { const x = (p[i].x - anchor.x) * back, k = i / n; if (x > -0.05 * k) p[i].x += (anchor.x - 0.05 * k * Math.sign(back) - p[i].x) * 0.5; const lim = anchor.y + 0.1 + k * 0.12 + Math.max(0, -x) * 0.35; if (p[i].y > lim) { p[i].y += (lim - p[i].y) * 0.35; q[i].y = p[i].y; } }
    const P = this.g.attributes.position.array, M = this.g.attributes.normal.array;
    for (let i = 0; i <= n; i++) { T.subVectors(p[Math.min(n, i + 1)], p[Math.max(0, i - 1)]).normalize(); W.copy(side); W.y += Math.sin(t * 4 - i * 0.6 + ph) * 0.35; W.addScaledVector(T, -W.dot(T)).normalize(); N.crossVectors(T, W); const k = i / n, w = this.w * (0.55 + Math.min(1, k * 4) * 0.45) * (1 - (1 - this.taper) * k), h = this.th; for (let s = 0; s < S; s++) { const a = s / S * 6.2832, c = Math.cos(a), b = Math.sin(a), o = (i * S + s) * 3; for (const [ax, j] of [['x', 0], ['y', 1], ['z', 2]]) { P[o + j] = p[i][ax] + W[ax] * c * w + N[ax] * b * h; M[o + j] = N[ax] * b + W[ax] * c * 0.25; } const l = Math.hypot(M[o], M[o + 1], M[o + 2]); M[o] /= l; M[o + 1] /= l; M[o + 2] /= l; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}
