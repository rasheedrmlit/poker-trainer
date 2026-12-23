// Shared rigging helpers for the sculpts.
import { at, mir } from './sdf.mjs';
export const LR = (n, p, t, r = 0, par) => [['L', 1], ['R', -1]].map(([s, k]) => ({ n: n + s, p: [p[0] * k, p[1], p[2]], t: [t[0] * k, t[1], t[2]], r: r * k, par: par[1] ? par[0] + s : par[0] }));
// Shoulder at S, arm hanging in its own space and rotated out by A for sculpting.
export const armKit = (S, A, u, f) => { const q = (l) => [S[0] + Math.sin(A) * l, S[1] - Math.cos(A) * l, S[2]]; return { arm: (g) => mir(at(g, S, A)), one: (g, k) => at(k < 0 ? (x, y, z) => g(-x, y, z) : g, [S[0] * k, S[1], S[2]], A * k), bones: [...LR('arm', S, q(u), A, ['chest']), ...LR('fore', q(u), q(u + f), 0, ['arm', 1]), ...LR('hand', q(u + f), q(u + f + 0.08), 0, ['fore', 1])] }; };
export const legs = (x, y0, y1, z = 0, sp = 0) => [...LR('leg', [x, y0, 0], [x + sp, y1, z], 0, ['hips']), ...LR('shin', [x + sp, y1, z], [x + sp, 0.09, 0], 0, ['leg', 1]), ...LR('foot', [x + sp, 0.08, 0], [x + sp, 0.03, 0.12], 0, ['shin', 1])];
export const claws = (m, list, color, bones, o = {}) => list.forEach((p) => m.hair(p, color, bones, { auto: 1, kind: 'gloss', sides: 7, n: 3, ...o }));
export const mirror = (l) => l.flatMap((p) => [p, p.map(([x, ...q]) => [-x, ...q])]);
