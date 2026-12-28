// The creatures in motion. Figures are sculpted in tools/foes.mjs.
import * as THREE from 'three';
import { figure, ease, Ribbon, dye } from './toon.js';
import * as faces from './faces.js';
import { mesh, joint, sph, tor, cyl, cone, halo, glow, shiny } from './kit.js';
import { turnTo, wrap, SIDES, walk, stars } from './pose.js';
import { makeBoss } from './bosses.js';
import slimeD from './models/slime.js';
import goblinD from './models/goblin.js';
import batD from './models/bat.js';
import skeletonD from './models/skeleton.js';
import orcD from './models/orc.js';
import wraithD from './models/wraith.js';
import impD from './models/imp.js';
import shellD from './models/shellback.js';
import budD from './models/thornbud.js';

// Creatures take on the colours of the place they live in.
const SLIME = { marsh: 0x6fbf3a, caves: 0x7a5cf0, sky: 0xff8fc0, snow: 0x9fe4ff, ruins: 0xe8b04a, forge: 0xff6a24, keep: 0xd8406a }, HOOD = { marsh: 0x2f6b5a, sky: 0x3b62c4, canyon: 0xd9762a, snow: 0x4a6fa5, forge: 0x4a3340, keep: 0x5a2a6a };
const ORC = { snow: { 0x6fa07c: 0x8fb0c4, 0xa32a3c: 0x2f5a9c }, forge: { 0x6fa07c: 0xa8604a, 0xa32a3c: 0x2a1a22 }, crypt: { 0x6fa07c: 0x7d86a0 }, sky: { 0xa32a3c: 0x3b62c4 }, ruins: { 0x6fa07c: 0xb09058 } }, SKEL = { ruins: { 0x4b4468: 0x9a6a2c, 0x6a2f8a: 0x1f8a8a }, sky: { 0x4b4468: 0x6a86b4 }, snow: { 0x4b4468: 0x4a7a9c, 0xf1e8d2: 0xe4f0f6 }, forge: { 0x4b4468: 0x3a2a30, 0xf1e8d2: 0xc9a68c }, crypt: { 0x4b4468: 0x3a4a5c } };

function slime(th) {
  const c = SLIME[th], fig = figure(c ? dye(slimeD, { 0x2f9dff: c }) : slimeD, { faceTex: faces.slime(), alpha: 0.86 }), B = fig.bones, o = wrap(fig); let sq = 0, was = true, lean = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.75); if (e.ground && !was) sq = 1; was = e.ground; sq *= Math.exp(-dt * 6);
    const at = e.seen && e.hops >= 1 ? 0.95 : 0.75, wind = e.ground && e.t > at && e.mode === 'walk' ? Math.min(1, (e.t - at) * 3.3) * (e.hops >= 1 ? 1.5 : 1) : 0, w = Math.sin(t * 4.5 + e.id), y = 1 - sq * Math.cos((1 - sq) * 9) * 0.38 - wind * 0.26 + (e.ground ? 0 : 0.2) + w * 0.025; fig.root.scale.set(1 + (1 - y) * 0.6, y, 1 + (1 - y) * 0.6);
    lean += ((e.ground ? w * 0.12 : -0.45) - lean) * (1 - Math.exp(-dt * 9)); B.mid.rotation.x = lean * 0.3; B.tip.rotation.x = lean * 1.3; B.tip.rotation.z = Math.sin(t * 3.1 + e.id) * 0.18; fig.flash(0);
  } };
}
function goblin(th) {
  const c = HOOD[th], fig = figure(c ? dye(goblinD, { 0xb32638: c }) : goblinD, { faceTex: faces.goblin() }), B = fig.bones, o = wrap(fig), st = stars(1.5, 0.3, 0.045); o.root.add(st); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.0); const a = 1 - Math.exp(-dt * 16), mad = Math.abs(e.vx) > 3, still = Math.abs(e.vx) < 0.1; ph += dt * (2 + Math.abs(e.vx) * 3.6); const s = Math.sin(ph + e.id), c = Math.cos(ph + e.id);
    walk(B, s, c, still ? 0.05 : mad ? 1 : 0.65, a, 1.2); ease(B.hips.position, 'y', fig.rest.hips.y - 0.03 + Math.abs(c) * 0.05, a); ease(B.chest.rotation, 'x', mad ? 0.42 : 0.22, a); B.chest.rotation.y = s * 0.2; ease(B.head.rotation, 'x', mad ? -0.4 : -0.2, a); B.head.rotation.z = Math.sin(t * 2.3) * 0.08; ease(B.head.rotation, 'y', -e.dir * 0.25, a);
    ease(B.armL.rotation, 'x', mad ? 0.9 : s * 0.6 - 0.2, a); ease(B.armL.rotation, 'z', 0.35, a); ease(B.foreL.rotation, 'x', -0.9, a); ease(B.armR.rotation, 'x', mad ? -2.0 + Math.sin(t * 13) * 0.5 : -0.55 - s * 0.3, a); ease(B.armR.rotation, 'z', -0.3, a); ease(B.foreR.rotation, 'x', mad ? -0.5 : -0.75, a);
    const wu = e.mode === 'windup', lu = e.mode === 'lunge', re = e.mode === 'rest', dz = e.mode === 'stun';
    if (wu) { ease(B.armR.rotation, 'x', 1.3, 0.35); ease(B.armR.rotation, 'z', -0.9, 0.35); ease(B.foreR.rotation, 'x', -1.4, 0.35); B.chest.rotation.y = -0.6; ease(B.hips.position, 'y', fig.rest.hips.y - 0.1, 0.3); ease(B.legL.rotation, 'x', -0.8, 0.3); ease(B.shinL.rotation, 'x', 1.0, 0.3); ease(B.legR.rotation, 'x', 0.35, 0.3); ease(B.shinR.rotation, 'x', 0.7, 0.3); }
    if (lu) { ease(B.armR.rotation, 'x', -1.6, 0.6); ease(B.armR.rotation, 'z', 0, 0.6); ease(B.foreR.rotation, 'x', -0.05, 0.6); B.chest.rotation.y = 0.6; ease(B.chest.rotation, 'x', 0.6, 0.5); ease(B.legL.rotation, 'x', -1.1, 0.5); ease(B.shinL.rotation, 'x', 0.4, 0.5); ease(B.legR.rotation, 'x', 0.9, 0.5); }
    if (re || dz) { ease(B.chest.rotation, 'x', 0.62 + Math.sin(t * 9) * 0.07, 0.2); ease(B.head.rotation, 'x', 0.15, 0.2); ease(B.armR.rotation, 'x', -0.5, 0.2); ease(B.armL.rotation, 'x', -0.5, 0.2); }
    fig.root.position.x = wu ? Math.sin(t * 60) * 0.018 : 0; st.visible = dz; st.rotation.y = t * 5; fig.flash(e.inv > 0.1 ? 0.7 : 0);
    for (const [n, z] of SIDES) { B['ear' + n].rotation.z = z * (Math.sin(ph * 2 + z) * 0.12 + (mad ? -0.35 : 0)); B['ear' + n].rotation.y = z * (mad ? 0.5 : 0.15); }
  } };
}
function bat() {
  const fig = figure(batD, { faceTex: faces.bat() }), B = fig.bones, o = wrap(fig);
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.7); const am = e.mode === 'aim', sw = e.mode === 'swoop', glide = sw && e.modeT > 0.15 && e.modeT < 0.85, p = t * 15 + e.id, f = glide ? 0.3 : Math.sin(p) * 0.75, g = glide ? -0.15 : Math.sin(p - 0.9) * 0.6;
    for (const [n, z] of SIDES) { ease(B['w1' + n].rotation, 'z', z * f, 0.6); ease(B['w2' + n].rotation, 'z', z * g, 0.6); B['w1' + n].rotation.y = z * (glide ? 0.5 : 0.15); B['ear' + n].rotation.x = sw ? -0.5 : Math.sin(t * 3 + z) * 0.1; }
    fig.root.position.y = 0.06 - (glide ? 0 : Math.sin(p) * 0.06); ease(fig.root.rotation, 'x', sw ? 0.55 : am ? -0.55 : 0.08, 0.15); fig.root.position.x = am ? Math.sin(t * 70) * 0.03 : 0; fig.flash(e.inv > 0.1 ? 0.7 : 0); ease(B.head.rotation, 'x', sw ? -0.4 : -0.05, 0.15);
  } };
}
function skeleton(th, king) {
  const pal = king ? { 0x4b4468: 0x2a2038, 0x6a2f8a: 0xa01f3c, 0xf1e8d2: 0xf3ecd8, 0x58f2ff: 0xff4a5a, 0xb9c9e0: 0xf0c04a } : SKEL[th], fig = figure(pal ? dye(skeletonD, pal) : skeletonD, { ink: king ? 0.016 : 0.011 }), B = fig.bones, o = wrap(fig), cape = new Ribbon(king ? { n: 12, len: 1.75, w: 0.46, color: 0xa01f3c, taper: 1.3 } : { n: 9, len: 0.8, w: 0.2, color: pal?.[0x6a2f8a] || 0x6a2f8a, taper: 1.15 }), eye = halo(king ? 0xff3040 : 0x40e8ff, 0.42, 0.4); eye.position.set(0, 0.185, 0.16); B.head.add(eye);
  if (king) B.head.add(mesh([[tor(0.165, 0.022, 6.2832, 28), 0xffc63a, [0, 0.3, -0.005], [Math.PI / 2, 0, 0]], [cyl(0.172, 0.166, 0.07, 28), 0xf0b030, [0, 0.335, -0.005]], ...[...Array(8)].flatMap((_, i) => { const a = i * Math.PI / 4; return [[cone(0.042, i % 2 ? 0.13 : 0.2, 4), 0xffc63a, [Math.sin(a) * 0.158, i % 2 ? 0.42 : 0.455, Math.cos(a) * 0.158 - 0.005]], [sph(0.024, 8, 6), i % 2 ? 0x4affc0 : 0xff3a5a, [Math.sin(a) * 0.175, 0.335, Math.cos(a) * 0.175 - 0.005]]]; })], shiny)); let c = 0, ph = 0; const an = new THREE.Vector3(), wd = new THREE.Vector3(), sd = new THREE.Vector3();
  return { ...o, extras: [cape.root], update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.95); const b = e.mode === 'bones' || king && (e.mode === 'enter' && e.modeT < 1.1 || e.dead), rise = b && !e.dead && e.modeT > (king ? 0.95 : 3.2), a = 1 - Math.exp(-dt * 16); c += ((b ? 1 : 0) - c) * (1 - Math.exp(-dt * 15)); ph += dt * (1.5 + Math.abs(e.vx) * 2.7); const s = Math.sin(ph + e.id), w = Math.cos(ph + e.id), k = 1 - c;
    walk(B, s, w, 0.6 * k, a); if (b) { B.legL.rotation.set(-1.6 * c, 0, 0.7 * c); B.legR.rotation.set(-1.3 * c, 0, -0.9 * c); B.shinL.rotation.x = 0.5; B.shinR.rotation.x = 1.4; } else { B.legL.rotation.z *= 0.8; B.legR.rotation.z *= 0.8; }
    B.hips.position.y = (fig.rest.hips.y - 0.03 + Math.abs(w) * 0.03) * k + 0.1 * c; B.hips.position.x = rise ? Math.sin(t * 60) * 0.03 : 0; ease(B.chest.rotation, 'x', b ? 1.25 : 0.14, a); B.chest.rotation.y = s * 0.12 * k; ease(B.head.rotation, 'x', b ? 0.5 : -0.12, a); ease(B.head.rotation, 'z', b ? 0.9 : Math.sin(t * 2) * 0.06, a); ease(B.head.rotation, 'y', b ? 0 : -e.dir * 0.2, a); B.jaw.rotation.x = b ? 0.4 : 0.08 + Math.abs(Math.sin(t * 7)) * 0.14;
    ease(B.armL.rotation, 'x', b ? -1.4 : s * 0.5, a); ease(B.armL.rotation, 'z', b ? 1.2 : 0.18, a); ease(B.foreL.rotation, 'x', b ? 0 : -0.5, a); ease(B.armR.rotation, 'x', b ? -1.4 : -0.55 - s * 0.12, a); ease(B.armR.rotation, 'z', b ? -1.3 : -0.12, a); ease(B.foreR.rotation, 'x', b ? 0 : -0.85 + s * 0.1, a);
    if (!king) { // sword cut and bone throw
      const q = e.modeT, sl = e.mode === 'slash', ts = e.mode === 'toss';
      if (sl) { const up = q < 0.45, cut = q < 0.75; ease(B.armR.rotation, 'x', up ? -2.7 : cut ? -0.5 : -0.6, up ? 0.3 : 0.55); ease(B.foreR.rotation, 'x', up ? -0.8 : -0.1, 0.5); ease(B.chest.rotation, 'x', up ? -0.15 : cut ? 0.55 : 0.4, 0.4); B.chest.rotation.y = up ? -0.4 : cut ? 0.5 : 0.2; B.hips.position.x = up ? Math.sin(t * 60) * 0.015 : 0; }
      if (ts) { const up = q < 0.5; ease(B.armL.rotation, 'x', up ? -2.9 : -0.8, up ? 0.3 : 0.6); ease(B.foreL.rotation, 'x', up ? -0.9 : -0.1, 0.5); ease(B.chest.rotation, 'x', up ? -0.2 : 0.45, 0.4); B.chest.rotation.y = up ? 0.5 : -0.4; }
      fig.flash(e.inv > 0.1 ? 0.7 : 0);
    }
    if (king && !b) { // big wind-ups so every swing can be read
      const q = e.mode === 'slash' ? ((e.modeT - 0.55) / (e.hp <= 8 ? 0.75 : 0.95) + 1) % 1 : 0, up = e.mode === 'windup' || e.mode === 'slash' && q > 0.4, cut = e.mode === 'dash' || e.mode === 'slash' && q < 0.4 && e.modeT > 0.5;
      if (up) { ease(B.armR.rotation, 'x', -2.7, 0.25); ease(B.foreR.rotation, 'x', -0.7, 0.25); ease(B.chest.rotation, 'x', -0.12, 0.2); B.chest.rotation.y = -0.35; } if (cut) { ease(B.armR.rotation, 'x', -0.75, 0.5); ease(B.foreR.rotation, 'x', -0.1, 0.5); ease(B.chest.rotation, 'x', 0.45, 0.4); B.chest.rotation.y = 0.4; } fig.flash(e.hitT > 0 ? 0.8 : e.dead ? Math.min(1, e.deadT / 2) : 0);
    }
    eye.material.opacity = b && !rise ? 0 : 0.38; o.root.updateMatrixWorld(true); an.set(0, 0.29, -0.13).applyMatrix4(B.chest.matrixWorld); const dir = Math.sin(o.turn.rotation.y); wd.set(-e.vx * 2 - dir * (king ? 4 : 1.5), 0, king ? -3 : -1.5); cape.update(an, wd, dt, t, sd.set(Math.cos(o.turn.rotation.y), 0, -dir), e.id);
  }, dispose() { fig.dispose(); cape.g.dispose(); } };
}
function orc(th, chief) {
  const c = chief ? { 0x6fa07c: 0xb5553a, 0x565d78: 0x2e2c3c, 0x3c3552: 0x4a2a24, 0xa32a3c: 0xe8a020, 0x9c3a34: 0x35202c, 0x2b2036: 0xd8402a } : ORC[th], fig = figure(c ? dye(orcD, c) : orcD, { faceTex: faces.orc(), ink: 0.013 }), B = fig.bones, o = wrap(fig), st = stars(2.25, 0.42); o.root.add(st); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.95); const ch = e.mode === 'charge', wu = e.mode === 'windup', sn = e.mode === 'stun', a = 1 - Math.exp(-dt * 13), cr = e.mode === 'crouch', lp = e.mode === 'leap' || e.mode === 'enter', rs = e.mode === 'rest', mv = !(wu || sn || cr || lp || rs); ph += dt * (ch ? 15 : 4.6) * (mv ? 1 : 0); const s = Math.sin(ph + e.id), c = Math.cos(ph + e.id);
    walk(B, s, c, mv ? (ch ? 0.95 : 0.55) : 0.08, a); ease(B.hips.position, 'y', fig.rest.hips.y - (wu ? 0.13 : 0.03) + Math.abs(c) * 0.05, a); if (wu) { ease(B.shinL.rotation, 'x', 0.7, a); ease(B.shinR.rotation, 'x', 0.7, a); ease(B.legL.rotation, 'x', -0.45, a); ease(B.legR.rotation, 'x', -0.3, a); }
    ease(B.chest.rotation, 'x', ch ? 0.5 : wu ? 0.3 : sn ? 0.35 : 0.12, a); B.chest.rotation.y = s * 0.12; ease(B.head.rotation, 'x', ch || wu ? -0.42 : sn ? 0.25 : -0.12, a); ease(B.head.rotation, 'z', sn ? Math.sin(t * 6) * 0.3 : 0, a); ease(B.head.rotation, 'y', -e.dir * 0.25, a);
    ease(B.armL.rotation, 'x', sn ? 0.1 : -0.55, a); ease(B.armL.rotation, 'y', sn ? 0.3 : -0.75, a); ease(B.armL.rotation, 'z', sn ? 0.35 : 0.1, a); ease(B.foreL.rotation, 'x', sn ? -0.2 : -0.42, a); ease(B.armR.rotation, 'x', ch ? 0.9 : wu ? 0.7 : s * 0.45, a); ease(B.armR.rotation, 'z', -0.28, a); ease(B.foreR.rotation, 'x', -0.65, a); o.turn.position.x = wu ? Math.sin(t * 55) * 0.025 : 0; st.visible = sn; st.rotation.y = t * 5; fig.flash((chief ? e.hitT > 0 : e.inv > 0.1) ? 0.75 : chief && e.dead ? Math.min(1, e.deadT / 2) : 0);
    if (e.mode === 'raise') { const up = e.modeT < 0.62, q = up ? 0.22 : 0.6; ease(B.armR.rotation, 'x', up ? -2.9 : -0.7, q); ease(B.foreR.rotation, 'x', up ? -0.4 : -0.1, q); ease(B.armL.rotation, 'x', up ? -2.5 : -0.8, q); ease(B.armL.rotation, 'y', 0, q); ease(B.chest.rotation, 'x', up ? -0.3 : 0.85, q); ease(B.hips.position, 'y', fig.rest.hips.y - (up ? 0 : 0.28), q); for (const [n] of SIDES) { ease(B['leg' + n].rotation, 'x', up ? 0 : -0.85, q); ease(B['shin' + n].rotation, 'x', up ? 0.1 : 1.3, q); } }
    if (cr || rs) { ease(B.hips.position, 'y', fig.rest.hips.y - 0.3, a); for (const [n] of SIDES) { ease(B['leg' + n].rotation, 'x', -0.95, a); ease(B['shin' + n].rotation, 'x', 1.5, a); ease(B['foot' + n].rotation, 'x', -0.5, a); } ease(B.chest.rotation, 'x', 0.6, a); ease(B.armR.rotation, 'x', rs ? -0.9 : 1.0, a); }
    if (lp) { ease(B.legL.rotation, 'x', -1.1, a); ease(B.shinL.rotation, 'x', 1.4, a); ease(B.legR.rotation, 'x', -0.4, a); ease(B.shinR.rotation, 'x', 1.1, a); ease(B.armR.rotation, 'x', -2.8, a); ease(B.foreR.rotation, 'x', -0.3, a); ease(B.chest.rotation, 'x', -0.1, a); } if (chief && e.dead) { ease(B.chest.rotation, 'x', 1.0, a); ease(B.hips.position, 'y', fig.rest.hips.y - 0.45, a); for (const [n] of SIDES) { ease(B['leg' + n].rotation, 'x', -1.2, a); ease(B['shin' + n].rotation, 'x', 2.1, a); } }
  } };
}
function wraith() {
  const fig = figure(wraithD, { alpha: 0.95 }), B = fig.bones, o = wrap(fig), gl = halo(0x7fe8ff, 1.0, 0.4), au = halo(0x6a7cff, 2.6, 0.22); gl.position.set(0, 0.12, 0.3); B.head.add(gl); au.position.set(0, 0.6, -0.4); o.root.add(au); let k = 1;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.85); const ga = e.mode === 'gather', lu = e.mode === 'lunge', gone = e.mode === 'faded', soon = ga ? 1 : gone ? e.modeT > 1.1 : e.modeT > 2.1, w = t * 2.4 + e.id; k += ((e.dead ? 0.7 : gone ? 0.16 : 0.95) - k) * (1 - Math.exp(-dt * 7)); fig.fade(Math.max(0.08, Math.min(0.95, k + (soon ? Math.sin(t * 26) * 0.14 : 0)))); gl.material.opacity = k * 0.5; au.material.opacity = k * 0.2;
    const sp = Math.min(1, Math.abs(e.vx) / 1.9); fig.root.position.y = Math.sin(w) * 0.05; ease(B.chest.rotation, 'x', 0.1 + sp * 0.28, 0.1); ease(B.head.rotation, 'x', -sp * 0.25 + Math.sin(w * 0.7) * 0.05, 0.1); B.head.rotation.z = Math.sin(w * 0.5) * 0.07;
    for (let i = 0; i < 3; i++) { B['tail' + i].rotation.x = sp * 0.3 + Math.sin(w * 1.6 - i * 0.9) * (0.1 + i * 0.07); B['tail' + i].rotation.z = Math.sin(w * 1.2 - i * 0.8) * 0.1; }
    for (const [n, z] of SIDES) { ease(B['arm' + n].rotation, 'x', gone ? -0.2 : -1.25 + Math.sin(w + z) * 0.14, 0.1); ease(B['arm' + n].rotation, 'z', -0.35 * z, 0.1); ease(B['fore' + n].rotation, 'x', gone ? -0.3 : -0.35 + Math.sin(w * 1.3 + z) * 0.12, 0.1); B['hand' + n].rotation.x = Math.sin(w * 1.7 + z) * 0.25; } if (ga || lu) { ease(B.chest.rotation, 'x', ga ? -0.35 : 0.7, 0.25); for (const [n, z] of SIDES) { ease(B['arm' + n].rotation, 'x', ga ? -2.6 : -1.7, 0.3); ease(B['arm' + n].rotation, 'z', ga ? 0.5 * z : -0.1 * z, 0.3); } } gl.scale.setScalar(ga ? 1.6 : 1); fig.flash(e.inv > 0.1 ? 0.7 : 0);
  } };
}
function imp() {
  const fig = figure(impD, { faceTex: faces.imp() }), B = fig.bones, o = wrap(fig), em = halo(0xff8a20, 0.9, 0); em.position.set(0, -0.12, 0.04); B.handR.add(em); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.9); const th = e.mode === 'throw', up = th && e.modeT < 0.48, a = 1 - Math.exp(-dt * 18); ph += dt * (3 + Math.abs(e.vx) * 5); const s = Math.sin(ph + e.id), c = Math.cos(ph + e.id), idle = Math.sin(t * 5 + e.id);
    walk(B, s, c, Math.abs(e.vx) < 0.1 ? 0.04 : 0.75, a, 1.1); ease(B.hips.position, 'y', fig.rest.hips.y - 0.02 + Math.abs(idle) * 0.045, a); ease(B.chest.rotation, 'x', up ? -0.2 : th ? 0.5 : 0.12, a); ease(B.chest.rotation, 'y', up ? -0.5 : th ? 0.5 : 0, a); ease(B.head.rotation, 'x', -0.12, a); B.head.rotation.z = idle * 0.07; ease(B.head.rotation, 'y', -e.dir * 0.2, a);
    ease(B.armR.rotation, 'x', up ? -2.9 : th ? -0.9 : -0.7 + idle * 0.12, a); ease(B.foreR.rotation, 'x', up ? -0.6 : -0.7, a); ease(B.armL.rotation, 'x', up ? -0.8 : -0.35 - idle * 0.12, a); ease(B.foreL.rotation, 'x', -0.8, a); em.material.opacity = up ? Math.min(0.95, e.modeT * 2.4) : 0; em.scale.setScalar(0.5 + e.modeT);
    const fl = e.mode === 'flip'; if (fl) { fig.root.rotation.x -= dt * 13; fig.root.position.y = 0.45 * Math.sin(Math.min(1, e.modeT / 0.4) * 3.14); } else { fig.root.rotation.x = 0; fig.root.position.y = 0; } fig.flash(e.inv > 0.1 ? 0.7 : 0);
    for (const [n, z] of SIDES) { B['wing' + n].rotation.y = z * (0.25 + Math.sin(t * 13 + e.id) * 0.4); B['ear' + n].rotation.z = z * Math.sin(t * 4 + z) * 0.1; } for (let i = 0; i < 3; i++) B['tail' + i].rotation.y = Math.sin(t * 4 - i * 0.7 + e.id) * 0.3;
  } };
}
const SHELL = { forge: { 0x3f9a8c: 0xb0402a, 0x24606a: 0x4a2028 }, snow: { 0x3f9a8c: 0x5f9ad8, 0x24606a: 0x2f5a9c }, canyon: { 0x3f9a8c: 0xc87a34, 0x24606a: 0x7a3a1c }, keep: { 0x3f9a8c: 0x7a3a9a, 0x24606a: 0x40205a }, ruins: { 0x3f9a8c: 0x2f9a9a, 0x24606a: 0x9a6a1c } };
function shellback(th) {
  const fig = figure(SHELL[th] ? dye(shellD, SHELL[th]) : shellD, { faceTex: faces.shellback() }), B = fig.bones, o = wrap(fig); let ph = 0, k = 0, spin = 0;
  return { ...o, update(e, t, dt) {
    const sl = e.mode === 'slide', sh = e.mode === 'shell' || sl || e.mode === 'stun', wake = e.mode === 'shell' && e.modeT > 4.4; k += ((sh ? 1 : 0) - k) * (1 - Math.exp(-dt * 18)); ph += dt * (2 + Math.abs(e.vx) * 7) * (sh ? 0 : 1); const s = Math.sin(ph), c = Math.cos(ph);
    if (sl) { spin += dt * 22 * e.dir; o.turn.rotation.y = spin; } else turnTo(o.turn, e.dir, dt, 1.0);
    fig.root.position.y = -0.17 * k * (1 - 0) + (sh ? 0 : Math.abs(c) * 0.025); fig.root.position.x = wake ? Math.sin(t * 55) * 0.04 : 0; fig.root.rotation.z = sh ? 0 : s * 0.05; B.head.position.z = fig.rest.head.z - 0.32 * k; B.head.position.y = fig.rest.head.y - 0.05 * k; B.head.scale.setScalar(Math.max(0.01, 1 - k * 0.98)); B.head.rotation.x = -0.08 + Math.sin(ph * 2) * 0.05; B.head.rotation.y = sh ? 0 : -e.dir * 0.35; B.tail.scale.setScalar(Math.max(0.01, 1 - k)); B.tail.rotation.y = s * 0.4;
    for (const [n, z] of [['FL', 1], ['BR', 1], ['FR', -1], ['BL', -1]]) { const q = s * z; B['leg' + n].rotation.x = -q * 0.65; B['leg' + n].position.y = fig.rest['leg' + n].y + Math.max(0, c * z) * 0.05; B['leg' + n].scale.setScalar(Math.max(0.01, 1 - k * 0.98)); } fig.flash(0);
  } };
}
function thornbud() {
  const fig = figure(budD, { faceTex: faces.thornbud() }), B = fig.bones, o = wrap(fig), ax = [0, 1, 2, 3, 4].map((i) => { const a = (36 + i * 72) * Math.PI / 180; return new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); }); let k = 0, was = 0, kick = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.75); const op = e.mode === 'open' || e.dead, warn = e.mode === 'shut' && e.seen && e.modeT > 0.85, w = Math.sin(t * 2.1 + e.id); k += ((op ? 1 : 0) - k) * (1 - Math.exp(-dt * 13)); if (e.fired > was) kick = 1; was = e.fired || 0; kick *= Math.exp(-dt * 9);
    ax.forEach((a, i) => B['pet' + i].quaternion.setFromAxisAngle(a, k * (0.95 + Math.sin(t * 3 + i) * 0.06) - (warn ? Math.abs(Math.sin(t * 40)) * -0.07 : 0))); B.stem.rotation.z = w * 0.07; B.stem.rotation.x = 0.1 * k - kick * 0.35; B.head.rotation.x = -0.12 * k + kick * 0.5; B.head.rotation.z = Math.sin(t * 2.1 - 0.8 + e.id) * 0.08; B.head.position.x = warn ? Math.sin(t * 60) * 0.02 : 0; const q = 1 + kick * 0.16; B.head.scale.set(q, 2 - q, q); fig.flash(e.inv > 0.1 && op ? 0.7 : 0);
  } };
}
// Bosses reuse a sculpt at a larger size, inside a wrapper so the game can still scale the outer root.
const grown = (m, k) => { const root = joint([0, 0, 0], m.root); m.root.scale.setScalar(k); return { ...m, root }; };
const warlord = (th) => grown(orc(th, true), 1.55), king = (th) => grown(skeleton(th, true), 1.6);
export const makeCreature = (type, theme) => ({ slime, goblin, bat, skeleton, orc, wraith, imp, shellback, thornbud, warlord, king })[type]?.(theme) || makeBoss(type, theme);
