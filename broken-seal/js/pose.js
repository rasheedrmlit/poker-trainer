// Small posing helpers shared by the creatures and the guardians.
import { ease } from './toon.js';
import { mesh, joint, sph, glow } from './kit.js';

export const turnTo = (o, dir, dt, k) => { o.rotation.y += (dir * k - o.rotation.y) * (1 - Math.exp(-dt * 10)); };
export const wrap = (fig) => { const turn = joint([0, 0, 0], fig.root), root = joint([0, 0, 0], turn); return { root, turn, dispose: () => fig.dispose() }; };
export const SIDES = [['L', 1], ['R', -1]];
export const walk = (B, s, c, k, a, bend = 1) => { for (const [n, z] of SIDES) { const q = s * z, w = c * z; ease(B['leg' + n].rotation, 'x', -q * k - 0.08, a); ease(B['shin' + n].rotation, 'x', (0.18 + Math.max(0, -w + 0.2) * 1.2 * k) * bend, a); ease(B['foot' + n].rotation, 'x', Math.max(0, -q) * 0.4 * k, a); } };
// Dizzy stars for anything that has run into a wall.
export const stars = (y, r, s = 0.06) => { const st = joint([0, y, 0]); for (let i = 0; i < 4; i++) { const m = mesh([[sph(s, 10, 8), 0xffe14a]], glow, false); m.position.set(Math.cos(i * 1.571) * r, 0, Math.sin(i * 1.571) * r); st.add(m); } st.visible = false; return st; };
