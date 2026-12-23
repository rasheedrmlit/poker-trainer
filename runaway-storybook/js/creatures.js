// The creatures in motion. Figures are sculpted in tools/foes.mjs.
import * as THREE from 'three';
import { figure, ease, Ribbon } from './toon.js';
import * as faces from './faces.js';
import { mesh, joint, sph, halo, glow } from './kit.js';
import slimeD from './models/slime.js';
import goblinD from './models/goblin.js';
import batD from './models/bat.js';
import skeletonD from './models/skeleton.js';
import orcD from './models/orc.js';
import dragonD from './models/dragon.js';

const turnTo = (o, dir, dt, k) => { o.rotation.y += (dir * k - o.rotation.y) * (1 - Math.exp(-dt * 10)); };
const wrap = (fig) => { const turn = joint([0, 0, 0], fig.root), root = joint([0, 0, 0], turn); return { root, turn, dispose: () => fig.dispose() }; };
const SIDES = [['L', 1], ['R', -1]];
const walk = (B, s, c, k, a, bend = 1) => { for (const [n, z] of SIDES) { const q = s * z, w = c * z; ease(B['leg' + n].rotation, 'x', -q * k - 0.08, a); ease(B['shin' + n].rotation, 'x', (0.18 + Math.max(0, -w + 0.2) * 1.2 * k) * bend, a); ease(B['foot' + n].rotation, 'x', Math.max(0, -q) * 0.4 * k, a); } };

function slime() {
  const fig = figure(slimeD, { faceTex: faces.slime(), alpha: 0.86 }), B = fig.bones, o = wrap(fig); let sq = 0, was = true, lean = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.75); if (e.ground && !was) sq = 1; was = e.ground; sq *= Math.exp(-dt * 6);
    const wind = e.ground && e.t > 0.8 ? Math.min(1, (e.t - 0.8) * 3.3) : 0, w = Math.sin(t * 4.5 + e.id), y = 1 - sq * Math.cos((1 - sq) * 9) * 0.38 - wind * 0.26 + (e.ground ? 0 : 0.2) + w * 0.025; fig.root.scale.set(1 + (1 - y) * 0.6, y, 1 + (1 - y) * 0.6);
    lean += ((e.ground ? w * 0.12 : -0.45) - lean) * (1 - Math.exp(-dt * 9)); B.mid.rotation.x = lean * 0.3; B.tip.rotation.x = lean * 1.3; B.tip.rotation.z = Math.sin(t * 3.1 + e.id) * 0.18; fig.flash(0);
  } };
}
function goblin() {
  const fig = figure(goblinD, { faceTex: faces.goblin() }), B = fig.bones, o = wrap(fig); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.0); const a = 1 - Math.exp(-dt * 16), mad = Math.abs(e.vx) > 3, still = Math.abs(e.vx) < 0.1; ph += dt * (2 + Math.abs(e.vx) * 3.6); const s = Math.sin(ph + e.id), c = Math.cos(ph + e.id);
    walk(B, s, c, still ? 0.05 : mad ? 1 : 0.65, a, 1.2); ease(B.hips.position, 'y', fig.rest.hips.y - 0.03 + Math.abs(c) * 0.05, a); ease(B.chest.rotation, 'x', mad ? 0.42 : 0.22, a); B.chest.rotation.y = s * 0.2; ease(B.head.rotation, 'x', mad ? -0.4 : -0.2, a); B.head.rotation.z = Math.sin(t * 2.3) * 0.08; ease(B.head.rotation, 'y', -e.dir * 0.25, a);
    ease(B.armL.rotation, 'x', mad ? 0.9 : s * 0.6 - 0.2, a); ease(B.armL.rotation, 'z', 0.35, a); ease(B.foreL.rotation, 'x', -0.9, a); ease(B.armR.rotation, 'x', mad ? -2.0 + Math.sin(t * 13) * 0.5 : -0.55 - s * 0.3, a); ease(B.armR.rotation, 'z', -0.3, a); ease(B.foreR.rotation, 'x', mad ? -0.5 : -0.75, a);
    for (const [n, z] of SIDES) { B['ear' + n].rotation.z = z * (Math.sin(ph * 2 + z) * 0.12 + (mad ? -0.35 : 0)); B['ear' + n].rotation.y = z * (mad ? 0.5 : 0.15); }
  } };
}
function bat() {
  const fig = figure(batD, { faceTex: faces.bat() }), B = fig.bones, o = wrap(fig);
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.7); const sw = e.mode === 'swoop', glide = sw && e.modeT > 0.15 && e.modeT < 0.85, p = t * 15 + e.id, f = glide ? 0.3 : Math.sin(p) * 0.75, g = glide ? -0.15 : Math.sin(p - 0.9) * 0.6;
    for (const [n, z] of SIDES) { ease(B['w1' + n].rotation, 'z', z * f, 0.6); ease(B['w2' + n].rotation, 'z', z * g, 0.6); B['w1' + n].rotation.y = z * (glide ? 0.5 : 0.15); B['ear' + n].rotation.x = sw ? -0.5 : Math.sin(t * 3 + z) * 0.1; }
    fig.root.position.y = 0.06 - (glide ? 0 : Math.sin(p) * 0.06); ease(fig.root.rotation, 'x', sw ? 0.55 : 0.08, 0.15); ease(B.head.rotation, 'x', sw ? -0.4 : -0.05, 0.15);
  } };
}
function skeleton() {
  const fig = figure(skeletonD), B = fig.bones, o = wrap(fig), cape = new Ribbon({ n: 9, len: 0.8, w: 0.2, color: 0x6a2f8a, taper: 1.15 }), eye = halo(0x40e8ff, 0.42, 0.4); eye.position.set(0, 0.185, 0.16); B.head.add(eye); let c = 0, ph = 0; const an = new THREE.Vector3(), wd = new THREE.Vector3(), sd = new THREE.Vector3();
  return { ...o, extras: [cape.root], update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.95); const b = e.mode === 'bones', rise = b && e.modeT > 3.2, a = 1 - Math.exp(-dt * 16); c += ((b ? 1 : 0) - c) * (1 - Math.exp(-dt * 15)); ph += dt * (1.5 + Math.abs(e.vx) * 2.7); const s = Math.sin(ph + e.id), w = Math.cos(ph + e.id), k = 1 - c;
    walk(B, s, w, 0.6 * k, a); if (b) { B.legL.rotation.set(-1.6 * c, 0, 0.7 * c); B.legR.rotation.set(-1.3 * c, 0, -0.9 * c); B.shinL.rotation.x = 0.5; B.shinR.rotation.x = 1.4; } else { B.legL.rotation.z *= 0.8; B.legR.rotation.z *= 0.8; }
    B.hips.position.y = (fig.rest.hips.y - 0.03 + Math.abs(w) * 0.03) * k + 0.1 * c; B.hips.position.x = rise ? Math.sin(t * 60) * 0.03 : 0; ease(B.chest.rotation, 'x', b ? 1.25 : 0.14, a); B.chest.rotation.y = s * 0.12 * k; ease(B.head.rotation, 'x', b ? 0.5 : -0.12, a); ease(B.head.rotation, 'z', b ? 0.9 : Math.sin(t * 2) * 0.06, a); ease(B.head.rotation, 'y', b ? 0 : -e.dir * 0.2, a); B.jaw.rotation.x = b ? 0.4 : 0.08 + Math.abs(Math.sin(t * 7)) * 0.14;
    ease(B.armL.rotation, 'x', b ? -1.4 : s * 0.5, a); ease(B.armL.rotation, 'z', b ? 1.2 : 0.18, a); ease(B.foreL.rotation, 'x', b ? 0 : -0.5, a); ease(B.armR.rotation, 'x', b ? -1.4 : -0.55 - s * 0.12, a); ease(B.armR.rotation, 'z', b ? -1.3 : -0.12, a); ease(B.foreR.rotation, 'x', b ? 0 : -0.85 + s * 0.1, a);
    eye.material.opacity = b && !rise ? 0 : 0.38; o.root.updateMatrixWorld(true); an.set(0, 0.29, -0.13).applyMatrix4(B.chest.matrixWorld); const dir = Math.sin(o.turn.rotation.y); wd.set(-e.vx * 2 - dir * 1.5, 0, -1.5); cape.update(an, wd, dt, t, sd.set(Math.cos(o.turn.rotation.y), 0, -dir), e.id);
  }, dispose() { fig.dispose(); cape.g.dispose(); } };
}
function orc() {
  const fig = figure(orcD, { faceTex: faces.orc(), ink: 0.013 }), B = fig.bones, o = wrap(fig), st = joint([0, 2.25, 0]); for (let i = 0; i < 4; i++) { const m = mesh([[sph(0.06, 10, 8), 0xffe14a]], glow, false); m.position.set(Math.cos(i * 1.571) * 0.42, 0, Math.sin(i * 1.571) * 0.42); st.add(m); } o.root.add(st); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.95); const ch = e.mode === 'charge', wu = e.mode === 'windup', sn = e.mode === 'stun', a = 1 - Math.exp(-dt * 13), mv = !(wu || sn); ph += dt * (ch ? 15 : 4.6) * (mv ? 1 : 0); const s = Math.sin(ph + e.id), c = Math.cos(ph + e.id);
    walk(B, s, c, mv ? (ch ? 0.95 : 0.55) : 0.08, a); ease(B.hips.position, 'y', fig.rest.hips.y - (wu ? 0.13 : 0.03) + Math.abs(c) * 0.05, a); if (wu) { ease(B.shinL.rotation, 'x', 0.7, a); ease(B.shinR.rotation, 'x', 0.7, a); ease(B.legL.rotation, 'x', -0.45, a); ease(B.legR.rotation, 'x', -0.3, a); }
    ease(B.chest.rotation, 'x', ch ? 0.5 : wu ? 0.3 : sn ? 0.35 : 0.12, a); B.chest.rotation.y = s * 0.12; ease(B.head.rotation, 'x', ch || wu ? -0.42 : sn ? 0.25 : -0.12, a); ease(B.head.rotation, 'z', sn ? Math.sin(t * 6) * 0.3 : 0, a); ease(B.head.rotation, 'y', -e.dir * 0.25, a);
    ease(B.armL.rotation, 'x', sn ? 0.1 : -0.55, a); ease(B.armL.rotation, 'y', sn ? 0.3 : -0.75, a); ease(B.armL.rotation, 'z', sn ? 0.35 : 0.1, a); ease(B.foreL.rotation, 'x', sn ? -0.2 : -0.42, a); ease(B.armR.rotation, 'x', ch ? 0.9 : wu ? 0.7 : s * 0.45, a); ease(B.armR.rotation, 'z', -0.28, a); ease(B.foreR.rotation, 'x', -0.65, a); o.turn.position.x = wu ? Math.sin(t * 55) * 0.025 : 0; st.visible = sn; st.rotation.y = t * 5; fig.flash(e.inv > 0.1 ? 0.75 : 0);
  } };
}
export function dragon() {
  const fig = figure(dragonD, { ink: 0.02 }), B = fig.bones, o = wrap(fig), maw = halo(0xff7a20, 2, 0); maw.position.set(0, -0.12, 0.72); B.head.add(maw); let open = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.12); const fly = e.mode === 'fly' || e.mode === 'enter', dead = e.dead, hurt = !dead && e.inv > 0.45, cr = e.mode === 'crouch', a = 1 - Math.exp(-dt * 9), p = t * 8.5, breath = Math.sin(t * 2);
    const f = dead ? -1.1 : fly ? Math.sin(p) * 0.7 : cr ? -0.45 : -0.12 + breath * 0.05, g = dead ? -0.5 : fly ? Math.sin(p - 0.9) * 0.5 : cr ? -0.5 : -0.3; for (const [n, z] of SIDES) { ease(B['w1' + n].rotation, 'z', z * f, fly ? 0.5 : a); ease(B['w2' + n].rotation, 'z', z * g, fly ? 0.5 : a); ease(B['w1' + n].rotation, 'y', z * (fly ? 0.15 : 0.75), a); ease(B['leg' + n].rotation, 'x', fly ? 0.75 : cr ? -0.35 : 0, a); ease(B['shin' + n].rotation, 'x', fly ? 0.5 : cr ? 0.55 : 0, a); ease(B['arm' + n].rotation, 'x', fly ? 0.4 : hurt ? -0.7 : breath * 0.06, a); ease(B['fore' + n].rotation, 'x', -0.1 + breath * 0.05, a); }
    const want = e.mode === 'perch' && e.modeT > 0.6 ? 0.18 + 0.42 * Math.max(0, Math.sin(e.modeT * 6)) : fly ? 0.35 : 0.04; open += ((hurt || dead ? 0.6 : want) - open) * (1 - Math.exp(-dt * 12)); B.jaw.rotation.x = open; maw.material.opacity = dead ? 0 : Math.min(0.9, open * 1.6);
    const dip = dead ? 0.55 : hurt ? -0.28 : e.mode === 'perch' ? 0.16 + open * 0.12 : cr ? 0.3 : fly ? 0.14 : 0; for (let i = 0; i < 4; i++) { ease(B['neck' + i].rotation, 'x', dip * (i < 2 ? 1.1 : 0.5) + Math.sin(t * 2 - i * 0.6) * 0.03, a); B['neck' + i].rotation.y = Math.sin(t * 1.3 - i * 0.5) * 0.05; } ease(B.head.rotation, 'x', (dead ? 0.2 : -dip * 2.6) - open * 0.2, a);
    for (let i = 0; i < 6; i++) { B['tail' + i].rotation.y = Math.sin(t * 2.1 - i * 0.65) * (0.09 + i * 0.025); ease(B['tail' + i].rotation, 'x', fly ? Math.sin(t * 4 - i * 0.6) * 0.09 - 0.05 : i > 3 ? 0.05 : 0, a); }
    ease(B.hips.position, 'y', fig.rest.hips.y + (cr ? -0.2 : fly ? 0.1 : breath * 0.015), a); ease(B.hips.rotation, 'x', fly ? 0.18 : cr ? 0.12 : 0, a); o.turn.position.x = hurt ? Math.sin(t * 70) * 0.07 : 0; o.turn.rotation.z = dead ? Math.min(0.9, e.deadT * 1.1) * -e.dir : 0; fig.flash(e.inv > 0.62 ? 0.8 : dead ? Math.min(1, e.deadT / 2) : 0);
  } };
}
export const makeCreature = (type) => ({ slime, goblin, bat, skeleton, orc, dragon })[type]();
