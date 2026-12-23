// Malik: a lean teen with swept locs, marigold bomber, long scarf and high-tops.
import { ell, limb, box, ring, tube, U, cut, both, grow, mir, at, warp, slab, above, below, smooth, onto, gradient } from './sdf.mjs';
import { Model } from './build.mjs';
const A = 0.7, S = [0.158, 1.2, -0.012], arm = (f) => mir(at(f, S, A)), sa = Math.sin(A), ca = Math.cos(A), along = (l) => [S[0] + sa * l, S[1] - ca * l, S[2]];
const LR = (n, p, t, r = 0, par) => [['L', 1], ['R', -1]].map(([s, k]) => ({ n: n + s, p: [p[0] * k, p[1], p[2]], t: [t[0] * k, t[1], t[2]], r: r * k, par: par[1] ? par[0] + s : par[0] }));
const HK = 0.092;
export const bones = [
  { n: 'hips', p: [0, 0.84, 0], t: [0, 0.9, 0] }, { n: 'chest', p: [0, 0.96, 0], t: [0, 1.2, 0], par: 'hips' }, { n: 'head', p: [0, 1.3, -0.02], t: [0, 1.6, 0], par: 'chest' }, { n: 'hair', p: [0, 1.6, -0.02], t: [0, 1.7, -0.02], par: 'head' },
  ...LR('arm', S, along(0.23), A, ['chest']), ...LR('fore', along(0.23), along(0.43), 0, ['arm', 1]), ...LR('hand', along(0.44), along(0.52), 0, ['fore', 1]),
  ...LR('leg', [HK - 0.012, 0.8, 0], [HK, 0.47, 0.006], 0, ['hips']), ...LR('shin', [HK, 0.47, 0.006], [HK, 0.13, -0.012], 0, ['leg', 1]), ...LR('foot', [HK, 0.12, -0.012], [HK, 0.04, 0.1], 0, ['shin', 1]),
];

export function hero() {
  const m = new Model('hero', bones, [[-0.66, -0.03, -0.42], [0.66, 1.9, 0.36]], 1.32);
  const SKIN = 0xa0653f, GOLD = 0xffae1a, INK = 0x24212f, RED = 0xe0303a, WHITE = 0xf6f3ee, PANT = 0x343a58;
  // --- head: cranium, cheek and a tapered jaw melted into one surface
  const skull = U(0.07, ell([0, 1.515, -0.015], [0.166, 0.172, 0.183]), ell([0, 1.415, 0.035], [0.116, 0.105, 0.125]), ell([0, 1.345, 0.088], [0.05, 0.034, 0.05]));
  const nose = U(0.03, skull, limb([0, 1.455, 0.158], [0, 1.418, 0.176], 0.008, 0.0135));
  const ear = cut(0.012, at(ell([0, 0, 0], [0.019, 0.047, 0.033]), [0.168, 1.452, -0.018], -0.14, -0.15, 0.3), at(ell([0.014, 0, 0.004], [0.012, 0.03, 0.018]), [0.168, 1.452, -0.018], -0.14, -0.15, 0.3));
  const head = U(0.022, nose, mir(ear));
  m.skin(U(0.045, head, limb([0, 1.4, -0.035], [0, 1.18, -0.03], 0.058, 0.068)), SKIN, ['head'], { kind: 'skin', h: 0.0105, box: [[-0.22, 1.14, -0.24], [0.22, 1.72, 0.24]] });
  m.face(nose, [0, 0, 0], [1.33, 1.63], 1.3, 'head');
  // fade: a close-cropped cap that thins toward the temples
  const line = (x, y, z) => { const f = smooth(0.0, 0.15, z), s = smooth(0.09, 0.15, Math.abs(x)); return y - (1.445 + f * 0.155 - s * f * 0.03); };
  m.skin(both(0.008, grow(skull, 0.009), (x, y, z) => -line(x, y, z)), 0x46302c, ['head'], { kind: 'cloth', h: 0.011, box: [[-0.22, 1.36, -0.24], [0.22, 1.74, 0.24]] });
  m.skin(both(0.03, grow(skull, 0.024), (x, y, z) => -(line(x, y, z) - 0.072 + smooth(0.02, 0.14, z) * 0.085)), 0x211a26, ['head'], { kind: 'cloth', h: 0.012, box: [[-0.24, 1.4, -0.26], [0.24, 1.78, 0.26]] });
  // locs: grown from the crown, swept forward and to one side, kept clear of the skull
  let seed = 5; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const loc = (th, ph, len, sweep, w = 0.026, cuff) => {
    const d = [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)], c = [0, 1.515, -0.015]; let p = c.map((v, i) => v + d[i] * [0.17, 0.178, 0.186][i]), v = d.map((q, i) => q * 0.62 + sweep[i] * 0.6); const pts = [[...c.map((q, i) => q + d[i] * 0.12), w * 0.8]], N = 6;
    for (let i = 0; i < N; i++) { const t = i / (N - 1); pts.push([...p, w * (i === N - 1 ? 0.22 : 1.05 - t * t * 0.55)]); v = v.map((q, k) => q + sweep[k] * 0.5 + (k === 1 ? -0.62 - t * 0.35 : 0) + (r() - 0.5) * 0.12); const l = Math.hypot(...v); v = v.map((q) => q / l); p = p.map((q, k) => q + v[k] * len / (N - 1)); const g = grow(skull, w * 1.05), e = g(...p); if (e < 0) { const n = gradient(g, ...p); p = p.map((q, k) => q - n[k] * e); } }
    m.hair(pts, 0x33262c, ['head', 'hair'], { sides: 8, n: 3 }); if (cuff) { const q = pts[4], q2 = pts[5]; m.hair([[q[0], q[1], q[2], q[3] * 1.16], [(q[0] * 2 + q2[0]) / 3, (q[1] * 2 + q2[1]) / 3, (q[2] * 2 + q2[2]) / 3, q[3] * 1.14]], 0xffc93a, ['head', 'hair'], { kind: 'metal', sides: 10, n: 2 }); }
  };
  const rows = [[0.12, 5, 0.19], [0.42, 10, 0.21], [0.72, 15, 0.205], [1.0, 19, 0.17]];
  rows.forEach(([th, n, len], j) => { for (let i = 0; i < n; i++) { const ph = (i + j * 0.5) / n * 6.283, fr = Math.cos(ph), side = Math.sin(ph); const brow = th > 0.9 && fr > 0.6; loc(th + (r() - 0.5) * 0.08, ph, brow ? 0.115 + r() * 0.03 : len * (0.92 + r() * 0.25), brow ? [0.75, 0.3, 0.3] : fr > -0.15 ? [0.4 + side * 0.25, 0.2, 0.42] : [side * 0.45, 0.06, -0.45], 0.0225 + r() * 0.0045, (j === 2 && [2, 4, 10].includes(i)) || (j === 3 && [5, 11].includes(i))); } });

  // --- arms and hands
  const fore = U(0.02, limb([0, -0.2, 0], [0, -0.33, 0.004], 0.041, 0.04), limb([0, -0.33, 0.004], [0, -0.45, 0], 0.038, 0.028));
  const fing = [0, 1, 2, 3].map((i) => { const z = 0.031 - i * 0.0195, l = [1, 1.08, 1.02, 0.85][i]; return tube([[0.004, -0.505, z, 0.0135], [0.006, -0.505 - 0.036 * l, z * 1.04, 0.0128], [-0.013, -0.505 - 0.06 * l, z, 0.0118], [-0.034, -0.505 - 0.05 * l, z * 0.95, 0.0098]], undefined, 3); });
  const palm = U(0.03, ell([0, -0.482, 0.002], [0.0235, 0.04, 0.038]), limb([0, -0.44, 0], [0, -0.47, 0], 0.028, 0.026)), thumb = tube([[0, -0.462, 0.024, 0.0155], [-0.01, -0.49, 0.05, 0.0145], [-0.02, -0.52, 0.053, 0.0115]], undefined, 3);
  const B = [[-0.66, 0.68, -0.13], [0.66, 1.15, 0.13]];
  m.skin(arm(U(0.012, fore, palm, thumb, ...fing)), SKIN, ['fore', 'hand'], { kind: 'skin', h: 0.0082, box: B });
  m.skin(arm(both(0.004, grow(U(0.014, palm, limb([0, -0.42, 0], [0, -0.46, 0], 0.03, 0.028), thumb, ...fing), 0.0055), slab(-0.522, -0.415))), INK, ['fore', 'hand'], { h: 0.0082, box: B });

  // --- tee, open bomber with a hollow front, ribbed trims
  const tee = U(0.07, ell([0, 1.12, 0.002], [0.15, 0.13, 0.104]), limb([0, 1.05, 0], [0, 0.86, 0], 0.13, 0.118, [1, 1, 0.76]), limb([0, 1.18, -0.03], [0, 1.25, -0.03], 0.075, 0.062));
  m.skin(tee, INK, ['chest', 'hips'], { box: [[-0.3, 0.72, -0.2], [0.3, 1.32, 0.2]] });
  const folds = (x, y, z) => 0.0045 * Math.sin(y * 62 + x * 34 + z * 21) * Math.sin(x * 19 - z * 27 + 1);
  const shape = warp(U(0.075, ell([0, 1.125, -0.012], [0.182, 0.14, 0.128]), limb([0, 1.08, -0.008], [0, 0.93, -0.006], 0.16, 0.17, [1, 1, 0.76]), mir(ell([0.15, 1.2, -0.012], [0.07, 0.055, 0.068]))), folds);
  const open = (x, y, z) => Math.max(Math.abs(x) - 0.052 - Math.max(0, y - 0.95) * 0.2, -z), wrap = (f) => cut(0.012, f, open);
  const bod = wrap(both(0.02, shape, slab(0.9, 1.27)));
  m.skin(bod, GOLD, ['chest', 'hips'], { h: 0.0125, box: [[-0.3, 0.84, -0.24], [0.3, 1.32, 0.22]] });
  m.skin(wrap(warp(both(0.014, grow(U(0.05, limb([0, 0.96, -0.006], [0, 0.88, -0.004], 0.168, 0.15, [1, 1, 0.77])), 0.006), slab(0.868, 0.925)), () => 0)), INK, ['chest', 'hips'], { h: 0.0105, box: [[-0.24, 0.84, -0.22], [0.24, 0.96, 0.2]] });
  const sleeve = warp(U(0.045, limb([0, 0.012, 0], [0, -0.13, 0], 0.07, 0.066), limb([0, -0.13, 0], [0, -0.3, 0.004], 0.064, 0.066), ell([0, -0.285, 0.002], [0.071, 0.045, 0.071])), (x, y, z) => 0.0052 * Math.sin(y * 88 + z * 34 + x * 22) * smooth(-0.02, -0.12, y));
  const SB = [[-0.5, 0.84, -0.13], [0.5, 1.32, 0.13]];
  m.skin(arm(both(0.02, sleeve, above(-0.325))), GOLD, ['chest', 'arm', 'fore'], { h: 0.0115, box: SB });
  m.skin(arm(both(0.012, grow(limb([0, -0.3, 0.002], [0, -0.37, 0.002], 0.05, 0.043), 0.004), slab(-0.362, -0.315))), INK, ['fore'], { h: 0.0105, box: SB });
  for (const [a, b, c] of [[-0.135, -0.095, INK], [-0.092, -0.072, WHITE]]) m.skin(arm(both(0.004, grow(sleeve, 0.0085), slab(a, b))), c, ['chest', 'arm', 'fore'], { h: 0.0075, box: SB });
  for (const s of [1, -1]) { // trims and pocket seams follow the cloth
    const e = []; for (let i = 0; i <= 9; i++) { const y = 0.9 + i * 0.036; e.push([s * (0.056 + Math.max(0, y - 0.95) * 0.2), y, 0.13, 0.0095]); } m.hair(onto(shape, e, 0.004), INK, ['chest', 'hips'], { auto: 1, kind: 'cloth', n: 3 });
    m.hair(onto(shape, [[s * 0.1, 1.0, 0.13, 0.0045], [s * 0.125, 0.975, 0.12, 0.0048], [s * 0.148, 0.945, 0.1, 0.0045]], 0.0015), 0xb86a08, ['chest', 'hips'], { auto: 1, kind: 'cloth', n: 3 });
  }
  // scarf wrap; the flying tails are simulated in the game
  m.skin(warp(U(0.022, ring([0, 1.262, -0.018], 0.093, 0.04, 0.16, [1.03, 0.9, 1]), ring([0, 1.232, -0.012], 0.11, 0.036, -0.08, [1.06, 0.85, 0.98]), ell([0.055, 1.215, -0.125], [0.05, 0.04, 0.035])), (x, y, z) => 0.004 * Math.sin(Math.atan2(x, z) * 7 + y * 70)), RED, ['chest', 'head'], { h: 0.0115, box: [[-0.22, 1.14, -0.24], [0.22, 1.36, 0.2]] });

  // --- joggers, belt, high-tops
  const leg = warp(U(0.045, limb([0.08, 0.82, 0], [HK, 0.49, 0.01], 0.08, 0.059), limb([HK, 0.49, 0.01], [HK, 0.2, -0.012], 0.06, 0.05), ell([HK, 0.21, -0.012], [0.06, 0.045, 0.061])), (x, y, z) => 0.006 * Math.sin(y * 74 + z * 44) * (Math.exp(-(((y - 0.47) / 0.07) ** 2)) + Math.exp(-(((y - 0.21) / 0.06) ** 2))) + 0.002 * Math.sin(y * 31 + x * 60));
  const pant = U(0.04, limb([0, 0.89, 0], [0, 0.84, 0], 0.122, 0.13, [1, 1, 0.8]), mir(leg)), PB = [[-0.25, 0.14, -0.2], [0.25, 0.95, 0.2]];
  m.skin(both(0.012, pant, slab(0.172, 0.905)), PANT, ['hips', 'leg', 'shin'], { h: 0.0125, box: PB });
  for (const s of [1, -1]) { const e = []; for (let i = 0; i <= 14; i++) e.push([s * 0.2, 0.86 - i * 0.045, 0, 0.0105]); m.hair(onto(pant, e, 0.004), GOLD, ['leg', 'shin', 'hips'], { auto: 1, kind: 'cloth', n: 3, flat: 0.8 }); }
  m.skin(both(0.006, grow(pant, 0.007), slab(0.862, 0.893)), 0x15131c, ['hips'], { h: 0.0105, box: [[-0.2, 0.83, -0.17], [0.2, 0.92, 0.17]] });
  m.skin(box([0, 0.877, 0.112], [0.028, 0.02, 0.01], 0.006), 0xffcf4a, ['hips'], { kind: 'metal', h: 0.0085, box: [[-0.06, 0.83, 0.07], [0.06, 0.92, 0.15]] });
  const SHB = [[-0.2, -0.02, -0.14], [0.2, 0.26, 0.24]], last = U(0.05, limb([HK, 0.19, -0.018], [HK, 0.1, -0.016], 0.053, 0.056), ell([HK, 0.058, -0.04], [0.055, 0.05, 0.062]), limb([HK, 0.06, 0.0], [HK + 0.012, 0.05, 0.125], 0.053, 0.05, [1.05, 0.8, 1]));
  const foot = (f) => mir(f);
  m.skin(foot(both(0.012, last, slab(0.03, 0.196))), RED, ['foot', 'shin'], { h: 0.0098, box: SHB });
  m.skin(foot(both(0.008, grow(last, 0.0095), slab(0.0, 0.036))), WHITE, ['foot'], { h: 0.0098, box: SHB });
  m.skin(foot(both(0.006, grow(last, 0.005), (x, y, z) => Math.max(0.108 - z + (y - 0.05) * 0.8, y - 0.085, 0.03 - y))), WHITE, ['foot'], { h: 0.0088, box: SHB });
  m.skin(foot(both(0.005, grow(last, 0.0045), (x, y, z) => Math.max(Math.abs(z + 0.02 - (y - 0.05) * 0.45) - 0.014, 0.036 - y, y - 0.13))), WHITE, ['foot'], { h: 0.0085, box: SHB });
  m.skin(foot(both(0.006, grow(last, 0.006), slab(0.176, 0.2))), INK, ['foot', 'shin'], { h: 0.0088, box: SHB });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const y = 0.095 + i * 0.022, z = 0.09 - i * 0.017; m.hair(onto(foot(last), [[s * (HK - 0.026), y, z, 0.0048], [s * (HK + 0.004), y + 0.008, z + 0.03, 0.0052], [s * (HK + 0.034), y, z, 0.0048]], 0.002), WHITE, ['foot'], { auto: 1, kind: 'cloth', n: 3, sides: 6 }); }
  return m;
}
