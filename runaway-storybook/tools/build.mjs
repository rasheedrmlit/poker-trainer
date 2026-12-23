// Assembles shells into one skinned model and packs it for the game.
import { mesh, strand } from './sdf.mjs';
export const KIND = { cloth: 0, skin: 1, hair: 2, metal: 3, glow: 4, gloss: 5 };

export class Model {
  constructor(name, bones, box, q = 1) { Object.assign(this, { name, box, q, bones, shells: [], v: 0, pos: [], nor: [], col: [], kind: [], si: [], sw: [], idx: [] }); this.bi = Object.fromEntries(bones.map((b, i) => [b.n, i])); }
  // bones: names that may move this shell; "arm" style names expand to L/R by side.
  weigh(p, names) {
    const c = []; for (let n of names) { if (this.bi[n] === undefined) n += p[0] >= 0 ? 'L' : 'R'; const b = this.bones[this.bi[n]], a = b.p, t = b.t || b.p, d = [0, 1, 2].map((i) => t[i] - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, h = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L)); c.push([this.bi[n], (Math.hypot(p[0] - a[0] - d[0] * h, p[1] - a[1] - d[1] * h, p[2] - a[2] - d[2] * h) + 0.004) ** -7]); }
    return c;
  }
  push(m, color, kind, w) {
    const o = this.v, k = KIND[kind] ?? 0, C = [color >> 16 & 255, color >> 8 & 255, color & 255];
    for (let i = 0; i < m.pos.length / 3; i++) { const p = m.pos.slice(i * 3, i * 3 + 3); this.pos.push(...p); this.nor.push(...m.nor.slice(i * 3, i * 3 + 3)); this.col.push(...C); this.kind.push(k);
      const c = w(p, m.T?.[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = c.reduce((a, b) => a + b[1], 0) || 1; let left = 255; for (let q = 0; q < 4; q++) { const v = q < c.length ? Math.round(c[q][1] / s * 255) : 0; this.si.push(c[q]?.[0] ?? 0); this.sw.push(q === 3 ? v : v); left -= v; } this.sw[this.sw.length - 4] += left; this.v++; }
    for (const i of m.idx) this.idx.push(i + o); return this;
  }
  skin(f, color, bones, { h = 0.014, kind = 'cloth', box = this.box } = {}) { const m = mesh(f, box[0], box[1], h * this.q); if (!m.idx.length) throw Error(this.name + ': empty shell ' + bones); return this.push(m, color, kind, (p) => this.weigh(p, bones)); }
  hair(pts, color, bones, o = {}) { const m = strand(pts, o), [a, b] = bones; return this.push(m, color, o.kind || 'hair', b && !o.auto ? (p, t) => [[this.bi[a], 1 - t * t + 0.01], [this.bi[b], t * t]] : (p) => this.weigh(p, bones)); }
  // Face patch: a curved sheet hugging the head for the drawn features.
  face(f, c, yr, ang, bone, nx = 34, ny = 26) { const P = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (i / nx * 2 - 1) * ang, y = yr[0] + (yr[1] - yr[0]) * j / ny, d = [Math.sin(a), 0, Math.cos(a)]; let t = 0.6; for (let q = 0; q < 60; q++) t -= f(c[0] + d[0] * t, y, c[2] + d[2] * t) * 0.7; t += 0.0045; P.push(d[0] * t + c[0], y, c[2] + d[2] * t); } this.patch = { nx, ny, bone, p: P.map((v) => +v.toFixed(4)) }; return this; }
  pack() {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; this.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    const b = (A, a) => Buffer.from(A.from(a).buffer).toString('base64'), wide = this.v > 65535;
    return { bones: this.bones, lo, hi, n: this.v, wide, face: this.patch, pos: b(Uint16Array, this.pos.map((v, i) => Math.round((v - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535))), nor: b(Int8Array, this.nor.map((v) => Math.round(v * 127))), col: b(Uint8Array, this.col), kind: b(Uint8Array, this.kind), si: b(Uint8Array, this.si), sw: b(Uint8Array, this.sw), idx: b(wide ? Uint32Array : Uint16Array, this.idx) };
  }
}
