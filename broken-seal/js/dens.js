// One landmark for each guardian's arena, standing just behind the fight.
import * as THREE from 'three';
import { sph, box, cap, cone, cyl, tor, mesh, joint, halo, glow, shiny } from './kit.js';
import { rocky, bone } from './scenery.js';
const PI = Math.PI, each = (n, f) => [...Array(n)].flatMap((_, i) => f(i, i / n * PI * 2));

const DEN = {
  // a ring of rune stones around an old stump
  woods(g, live) {
    const S = 0x8f9a94, M = 0x6fae4a, xs = [-5.6, -3.5, -1.3, 1.3, 3.5, 5.6], hs = [2.3, 3.1, 3.8, 3.8, 3.0, 2.2];
    g.add(mesh([...xs.flatMap((x, i) => [[rocky(box(1.05, hs[i], 0.6, 0.2, 4), 0.05, i + 2), S, [x, hs[i] / 2 - 0.1, -Math.cos(x * 0.25) * 0.5], [0, 0, (i % 2 ? 1 : -1) * 0.05]], [sph(0.56, 14, 8), M, [x, hs[i] - 0.06, -Math.cos(x * 0.25) * 0.5], [0, 0, 0], [1, 0.28, 0.62]]]), [rocky(box(3.9, 0.6, 0.72, 0.2, 4), 0.05, 9), S, [0, 3.95, -0.5]], [sph(1.7, 18, 8), M, [0, 4.24, -0.5], [0, 0, 0], [1, 0.12, 0.24]]]));
    const r = mesh(xs.flatMap((x, i) => { const y = hs[i] * 0.58, z = 0.36 - Math.cos(x * 0.25) * 0.5; return [[tor(0.2, 0.035, 5, 18), 0xffd86a, [x, y, z], [0, 0, i]], [box(0.05, 0.55, 0.04, 0.01, 1), 0xffd86a, [x, y - 0.32, z]]]; }), glow, false); g.add(r); const h = halo(0xffc84a, 7, 0.2); h.position.set(0, 2.2, 0.3); g.add(h); live.push((t) => { h.material.opacity = 0.17 + Math.sin(t * 1.6) * 0.07; });
  },
  // a drowned moon gate hung with lanterns
  marsh(g, live) {
    const R = 0xb8433a, W = 0x7a4a3a, L = 0x5f9a3a; g.add(mesh([[tor(2.5, 0.24, PI * 2, 48), R, [0, 2.2, 0]], [tor(2.5, 0.1, PI * 2, 48), 0xf0c050, [0, 2.2, 0.2]], ...[-1, 1].flatMap((s) => [[cyl(0.2, 0.26, 4.6, 12), W, [s * 3.1, 2.2, 0]], [cap(0.13, 6.8, 8), R, [s * 0.05, 4.95, 0], [0, 0, PI / 2]], [cone(0.35, 0.9, 6), R, [s * 3.8, 5.1, 0], [0, 0, -s * 1.1]]]), [box(7.4, 0.24, 0.9, 0.1, 2), 0x3f5a4a, [0, 5.15, 0]], ...each(9, (i) => [[cap(0.025, 0.6 + (i % 3) * 0.35, 5), L, [-3.2 + i * 0.8, 4.55 - (i % 3) * 0.17, 0.2]]]), ...[-4.6, 4.6].flatMap((x, i) => [[cyl(1.1, 1.0, 0.1, 22), 0x4f9a4a, [x, 0.08, 0.5]], [cone(0.2, 0.5, 6), 0xff9ac8, [x + 0.3, 0.32, 0.5]], ...each(6, (k, a) => [[sph(0.2, 10, 8), i ? 0xffc0dc : 0xff9ac8, [x + 0.3 + Math.cos(a) * 0.22, 0.25, 0.5 + Math.sin(a) * 0.22], [0, 0, 0], [0.8, 0.9, 0.8]]])])]));
    const ls = [-1.4, 1.4].map((x) => { const j = joint([x, 4.9, 0.4], mesh([[cyl(0.02, 0.02, 0.7, 5), 0x3a2a2a, [0, -0.35, 0]], [sph(0.36, 16, 12), 0xff8a3a, [0, -0.95, 0], [0, 0, 0], [1, 1.15, 1]]], glow, false), halo(0xff9a40, 3, 0.5)); j.children[1].position.set(0, -0.95, 0.2); g.add(j); return j; }); live.push((t) => ls.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.12; }));
  },
  // the weaver's great web, with bundles hung in it
  caves(g, live) {
    const C = [0, 3.4], arms = each(12, (i, a) => [[4.4 + (i % 3) * 0.7, a + 0.13]]), l = [];
    for (const [r, a] of arms) l.push([cyl(0.022, 0.022, r, 5), 0xe6e0ff, [C[0] + Math.cos(a) * r / 2, C[1] + Math.sin(a) * r / 2, 0], [0, 0, a - PI / 2]]);
    for (let k = 1; k <= 7; k++) arms.forEach(([, a], i) => { const b = arms[(i + 1) % 12][1] + (i === 11 ? PI * 2 : 0), r = k * 0.58, m = (a + b) / 2, sag = r * 0.93, p = [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(m) * sag * 0.97, Math.sin(m) * sag * 0.97], [Math.cos(b) * r, Math.sin(b) * r]]; for (const [u, v] of [[p[0], p[1]], [p[1], p[2]]]) { const dx = v[0] - u[0], dy = v[1] - u[1]; l.push([cyl(0.014, 0.014, Math.hypot(dx, dy), 4), 0xd8d0ff, [C[0] + (u[0] + v[0]) / 2, C[1] + (u[1] + v[1]) / 2, 0], [0, 0, Math.atan2(dy, dx) - PI / 2]]); } });
    g.add(mesh(l.filter((q) => q[2][1] > 0), glow, false)); const h = halo(0xa080ff, 9, 0.18); h.position.set(0, 3.4, -0.3); g.add(h);
    const bs = [[-2.6, 5.2], [2.9, 4.6], [1.2, 6.0]].map(([x, y], i) => { const j = joint([x, y, 0.3], mesh([[cyl(0.015, 0.015, 1, 5), 0xffffff, [0, -0.5, 0]], [cap(0.3, 0.55, 12), 0xe4def4, [0, -1.4, 0]], ...each(5, (k) => [[tor(0.31, 0.025, PI * 2, 18), 0xb8acd8, [0, -1.72 + k * 0.17, 0], [PI / 2 + (k % 2 ? 0.25 : -0.25), 0, 0]]])])); g.add(j); return j; }); live.push((t) => bs.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.09; }));
  },
  // the griffin's nest on its broken plinth
  sky(g) {
    const S = 0xeef0fa, G = 0xf0c050; g.add(mesh([[cyl(2.3, 2.6, 0.5, 28), S, [0, 0.25, 0]], [cyl(1.5, 1.6, 1.1, 24), 0xdcdff0, [0, 1.0, 0]], [cyl(2.0, 1.6, 0.3, 28), S, [0, 1.65, 0]], ...each(34, (i, a) => [[cap(0.075, 1.35, 5), [0xb88a50, 0x8a6238, 0xd8b070][i % 3], [Math.cos(a) * 1.65, 1.95 + (i % 4) * 0.17, Math.sin(a) * 1.65], [0.25 * Math.sin(i * 2), -a, PI / 2 - 0.15 + (i % 3) * 0.15], [1, 1, 1]]]), ...[[-0.6, 0.5], [0.1, 0.75], [0.72, 0.4]].map(([x, z], i) => [sph(0.46, 18, 14), [0xbfe0ff, 0xffe6b0, 0xd0f0dc][i], [x, 2.55, z], [0, 0, x * 0.2], [0.85, 1.15, 0.85]]), ...[-1, 1].flatMap((s) => [[cyl(0.32, 0.36, s < 0 ? 4.6 : 2.5, 14), S, [s * 4.3, s < 0 ? 2.3 : 1.25, 0]], [box(1.0, 0.3, 1.0, 0.06, 2), G, [s * 4.3, 0.15, 0]]]), [box(1.0, 0.3, 1.0, 0.06, 2), G, [-4.3, 4.65, 0]], ...[[-2.6, 0.1, 1.5], [3.0, 0.7, 1.3]].map(([x, r, z]) => [cone(0.13, 0.9, 5), 0x3f78c0, [x, 0.12, z], [0, 0, PI / 2 + r * 0.2], [1, 1, 0.3]])]));
  },
  // the yeti's den: an ice cave with old bones by the door
  snow(g) {
    const W = 0xf2f8ff, I = 0x9fd8f8; g.add(mesh([...each(11, (i) => { const a = i / 10 * PI; return [[rocky(sph(0.95, 14, 10), 0.07, i + 1), i % 2 ? W : 0xdfeaf8, [Math.cos(a) * 2.9, Math.sin(a) * 3.2 + 0.3, -0.1], [0, 0, 0], [1.05, 1, 0.9]]]; }), [sph(2.6, 26, 18), 0x24406e, [0, 0.4, -0.7], [0, 0, 0], [1, 1.05, 0.35]], ...[-1.9, -1.2, -0.5, 0.3, 1.0, 1.7].map((x, i) => [cone(0.17, 0.9 + (i % 3) * 0.35, 7), I, [x, 2.75 - Math.abs(x) * 0.45, 0.55], [PI, 0, 0]]), ...[-1, 1].flatMap((s) => [[cone(0.42, 2.2, 6), I, [s * 4.4, 1.0, 0.1], [0, 0, -s * 0.15]], [cone(0.28, 1.3, 6), 0xc8ecff, [s * 4.9, 0.6, 0.35], [0, 0, -s * 0.35]]])]), joint([-1.5, 0, 1.3], mesh(bone)), joint([1.7, 0, 1.4], mesh(bone)));
    const e = halo(0x6fd0ff, 4.6, 0.35); e.position.set(0, 1.3, 0.4); g.add(e);
  },
  // the colossus's empty gate
  ruins(g, live) {
    const S = 0xe0b878, D = 0xb88a50, B = 0x2f6f9c, T = 0x3ff0d0; g.add(mesh([...[-1, 1].flatMap((s) => [[box(1.5, 4.6, 1.1, 0.12, 3), S, [s * 2.7, 2.3, 0]], [box(1.8, 0.45, 1.3, 0.1, 2), D, [s * 2.7, 0.22, 0]], [box(1.56, 0.35, 1.16, 0.06, 2), B, [s * 2.7, 3.9, 0]], [box(1.0, 1.0, 1.0, 0.12, 3), D, [s * 5.0, 0.45, 0.3], [0, s * 0.4, 0]]]), [box(7.6, 0.9, 1.3, 0.12, 3), S, [0, 5.0, 0]], [box(8.0, 0.3, 1.45, 0.08, 2), D, [0, 5.55, 0]], [box(3.9, 4.5, 0.3, 0.05, 2), 0x7a5430, [0, 2.3, -0.45]], [sph(0.55, 20, 14), 0xf4c040, [0, 5.05, 0.66], [0, 0, 0], [1, 1, 0.25]], ...[-1, 1].map((s) => [cap(0.13, 1.3, 8), 0xf4c040, [s * 1.15, 5.1, 0.66], [0, 0, PI / 2 + s * 0.12], [1, 1, 0.4]])]));
    const r = mesh([-1, 1].flatMap((s) => each(4, (i) => [[box(0.5, 0.07, 0.04, 0.02, 1), T, [s * 2.7, 1.1 + i * 0.62, 0.57]], [box(0.07, 0.36, 0.04, 0.02, 1), T, [s * 2.7 + (i % 2 ? 0.2 : -0.2), 1.28 + i * 0.62, 0.57]]])), glow, false), h = halo(0x3ff0d0, 6, 0.25); h.position.set(0, 2.2, 0.1); g.add(r, h); live.push((t) => { h.material.opacity = 0.2 + Math.sin(t * 1.5) * 0.09; });
  },
  // a giant crucible pouring into the pit the wyrm swims in
  forge(g, live) {
    const K = 0x3f3440, E = 0x5a4a58, O = 0xe07a2a; g.add(mesh([[cyl(1.75, 1.2, 2.2, 26), K, [0, 4.6, 0]], [tor(1.75, 0.16, PI * 2, 34), O, [0, 5.7, 0], [PI / 2, 0, 0]], [tor(1.52, 0.1, PI * 2, 30), E, [0, 4.4, 0], [PI / 2, 0, 0]], ...[-1, 1].flatMap((s) => [[box(0.5, 6.0, 0.6, 0.08, 2), E, [s * 2.6, 3.0, 0]], [cyl(0.24, 0.24, 1.1, 14), O, [s * 2.1, 4.9, 0], [0, 0, PI / 2]], [box(1.1, 0.4, 1.1, 0.08, 2), O, [s * 2.6, 0.2, 0]]]), [box(5.8, 0.45, 0.65, 0.08, 2), E, [0, 6.2, -0.2]], [tor(1.55, 0.24, PI * 2, 30), E, [0, 0.14, 0], [PI / 2, 0, 0]]]));
    const f = mesh([[cyl(0.34, 0.24, 3.5, 12), 0xffb030, [0, 1.75, 0.25]], [cyl(0.17, 0.12, 3.5, 10), 0xfff4b0, [0, 1.75, 0.45]], [cyl(1.42, 1.42, 0.1, 28), 0xff8a20, [0, 0.16, 0]], [cyl(1.6, 1.6, 0.08, 28), 0xffc040, [0, 5.68, 0]]], glow, false), h = halo(0xff8a30, 7, 0.4); h.position.set(0, 1.2, 0.6); g.add(f, h); live.push((t) => { f.scale.x = 1 + Math.sin(t * 9) * 0.05; h.material.opacity = 0.36 + Math.sin(t * 7) * 0.07; });
  },
};
export function buildDen(world, theme, group, live) { const a = world.arena; if (!a || !DEN[theme]) return; const g = joint([a.mid, a.floor, -2.75]); DEN[theme](g, live); group.add(g); }
// Keeps ordinary trees and stones from growing through a landmark.
export const denSpace = (world, theme) => { const a = world.arena; return a && DEN[theme] ? (x) => Math.abs(x - a.mid) < 6.6 : () => false; };
