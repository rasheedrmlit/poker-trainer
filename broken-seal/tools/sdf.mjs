// Sculpting maths. A form is a function giving distance to its surface, so
// forms can be melted together, carved and dressed before being meshed once.
const { hypot, min, max, abs, sqrt, sin, cos } = Math;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const ell = ([cx, cy, cz], [rx, ry, rz]) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz; const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / rx / rx, y / ry / ry, z / rz / rz);
  return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
// Tapered limb. `sq` flattens the cross-section on each axis.
export const limb = (a, b, ra, rb, sq = [1, 1, 1]) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz || 1e-9, m = min(...sq);
  return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const h = cl((x * bx + y * by + z * bz) / L); return (hypot((x - bx * h) / sq[0], (y - by * h) / sq[1], (z - bz * h) / sq[2]) - (ra + (rb - ra) * h)) * m; };
};
export const box = ([cx, cy, cz], [hx, hy, hz], r = 0.01) => (x, y, z) => { const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; };
export const ring = ([cx, cy, cz], R, r, tilt = 0, sq = [1, 1, 1]) => { const c = cos(tilt), s = sin(tilt); return (x, y, z) => { x = (x - cx) / sq[0]; y -= cy; z = (z - cz) / sq[2]; const y1 = y * c + z * s, z1 = -y * s + z * c; return hypot(hypot(x, z1) - R, y1 / sq[1]) * min(1, sq[1]) - r; }; };
export function spline(pts, n = 6) { // Catmull-Rom through points of any dimension
  const o = [], P = (i) => pts[cl(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); o.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  o.push(pts.at(-1)); return o;
}
// Curved limb through [x, y, z, radius] points.
export const tube = (pts, sq, n = 5) => { const s = spline(pts, n), l = []; for (let i = 0; i < s.length - 1; i++) l.push(limb(s[i], s[i + 1], s[i][3], s[i + 1][3], sq)); return (x, y, z) => { let d = 1e9; for (const f of l) { const v = f(x, y, z); if (v < d) d = v; } return d; }; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const U = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const cut = (k, a, ...b) => (x, y, z) => { let d = a(x, y, z); for (const g of b) d = -smin(-d, g(x, y, z), k); return d; };
export const both = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), -b(x, y, z), k);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
export const mir = (f) => (x, y, z) => f(abs(x), y, z);
export const at = (f, p, rz = 0, rx = 0, ry = 0) => { const c = cos(rz), s = sin(rz), a = cos(rx), b = sin(rx), e = cos(ry), g = sin(ry); return (x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; let x1 = x * c + y * s, y1 = -x * s + y * c; let y2 = y1 * a + z * b, z2 = -y1 * b + z * a; return f(x1 * e - z2 * g, y2, x1 * g + z2 * e); }; };
export const warp = (f, d) => (x, y, z) => f(x, y, z) + d(x, y, z);
export const above = (h) => (x, y) => h - y;
export const below = (h) => (x, y) => y - h;
export const slab = (a, b) => (x, y) => max(a - y, y - b);
export const poly = (pts, z0, th) => { const n = pts.length; return (x, y, z) => { let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = cl((wx * ex + wy * ey) / (ex * ex + ey * ey)), dx = wx - ex * t, dy = wy - ey * t; d = min(d, dx * dx + dy * dy); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } const q = s * sqrt(d), w = abs(z - (typeof z0 === 'function' ? z0(x, y) : z0)) - th; return min(max(q, w), 0) + hypot(max(q, 0), max(w, 0)); }; };

const E = 1e-3;
export function gradient(f, x, y, z) { const a = f(x + E, y, z) - f(x - E, y, z), b = f(x, y + E, z) - f(x, y - E, z), c = f(x, y, z + E) - f(x, y, z - E), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }

// Surface nets, then each vertex is pulled onto the true surface.
export function mesh(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [X, Y, Z] = n, g = new Float32Array(X * Y * Z).fill(9), B = 4, R = B * h * 1.05;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h); const far = abs(c) > R * 1.9;
    for (let c1 = k; c1 < min(k + B, Z); c1++) for (let b1 = j; b1 < min(j + B, Y); b1++) for (let a1 = i; a1 < min(i + B, X); a1++) g[a1 + X * (b1 + Y * c1)] = far ? c : f(lo[0] + a1 * h, lo[1] + b1 * h, lo[2] + c1 * h);
  }
  const id = new Int32Array(X * Y * Z).fill(-1), pos = [], nor = [], idx = [], O = [0, 1, X, X + 1, X * Y, X * Y + 1, X * Y + X, X * Y + X + 1];
  const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const b = i + X * (j + Y * k); let m = 0; for (let q = 0; q < 8; q++) if (g[b + O[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [p, q] of ED) { const u = g[b + O[p]], v = g[b + O[q]]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; c++; }
    let P = [lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h], N; const S = P.slice();
    for (let s = 0; s < 3; s++) { N = gradient(f, ...P); const d = cl(f(...P), -h * 0.5, h * 0.5); P = P.map((v, a) => cl(v - N[a] * d, S[a] - h * 0.8, S[a] + h * 0.8)); }
    id[b] = pos.length / 3; pos.push(...P); nor.push(...gradient(f, ...P));
  }
  const D = [1, X, X * Y];
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const b = i + X * (j + Y * k), s = g[b] < 0; for (let a = 0; a < 3; a++) { if (s === g[b + D[a]] < 0) continue; const u = D[(a + 1) % 3], v = D[(a + 2) % 3], q = [id[b - u - v], id[b - v], id[b], id[b - u]]; if (q.includes(-1)) continue; if (s) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return { pos, nor, idx };
}
// Strand: a tapered, optionally flattened sweep along a curve of [x, y, z, radius].
export function strand(pts, { sides = 8, flat = 1, n = 5, up = [0, 0, 1] } = {}) {
  const s = spline(pts, n), pos = [], nor = [], idx = [], T = []; let [ux, uy, uz] = up; const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nm = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = [ux, uy, uz];
  s.forEach((p, i) => { const t = nm(sub(s[min(i + 1, s.length - 1)], s[max(i - 1, 0)])); let v = nm(cr(t, u)); if (hypot(...cr(t, u)) < 0.05) v = nm(cr(t, [1, 0, 0.2])); u = nm(cr(v, t)); for (let k = 0; k < sides; k++) { const a = k / sides * 6.28318, c = cos(a), d = sin(a); for (let q = 0; q < 3; q++) pos.push(p[q] + (v[q] * c + u[q] * d * flat) * p[3]); nor.push(...nm([0, 1, 2].map((q) => v[q] * c * flat + u[q] * d))); T.push(i / (s.length - 1)); } });
  for (let i = 0; i < s.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides; idx.push(a, a + sides, b, b, a + sides, b + sides); }
  for (const e of [0, s.length - 1]) { const c = pos.length / 3; pos.push(...s[e].slice(0, 3)); nor.push(...nm(sub(s[e], s[e ? e - 1 : 1]))); T.push(e ? 1 : 0); for (let k = 0; k < sides; k++) { const a = e * sides + k, b = e * sides + (k + 1) % sides; e ? idx.push(a, c, b) : idx.push(b, c, a); } }
  return { pos, nor, idx, T };
}
// Slide points onto a surface, for seams and trims.
export const onto = (f, pts, lift = 0) => pts.map((p) => { let q = p.slice(0, 3); for (let i = 0; i < 12; i++) { const n = gradient(f, ...q), d = f(...q) - lift; q = q.map((v, a) => v - n[a] * d * 0.8); } return [...q, p[3]]; });
