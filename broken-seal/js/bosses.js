// The chapter guardians in motion. Figures are sculpted in tools/bosses.mjs and fetched after the title is up.
import * as THREE from 'three';
import { figure, ease } from './toon.js';
import { mesh, joint, sph, cyl, halo, glow, shiny, cel } from './kit.js';
import { turnTo, wrap, SIDES, walk, stars } from './pose.js';

const D = {}, NEED = { treant: ['treant'], toad: ['toad'], spider: ['spider'], griffin: ['griffin'], yeti: ['yeti'], golem: ['golem', 'fist'], wyrm: ['wyrm', 'link'], dragon: ['dragon'] };
export const loadBosses = async () => { for (const n of Object.values(NEED).flat()) D[n] ||= (await import(`./models/${n}.js`)).default; };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const swell = (e) => (e.hitT > 0 ? 0.8 : e.dead ? Math.min(1, e.deadT / 2) : 0);

function treant() {
  const fig = figure(D.treant, { ink: 0.018 }), B = fig.bones, o = wrap(fig), eye = halo(0xffc030, 1.3, 0.4); eye.position.set(0, 0.78, 0.6); B.chest.add(eye); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.82); const a = 1 - Math.exp(-dt * 9), mv = e.mode === 'walk', sl = e.mode === 'slam', ts = e.mode === 'toss', up = sl && e.modeT < 0.74, hit = sl && !up && e.modeT < 1.7, en = e.mode === 'enter'; ph += dt * (mv ? 3.2 : 1.2); const s = Math.sin(ph), c = Math.cos(ph), br = Math.sin(t * 1.8);
    walk(B, s, c, mv ? 0.5 : 0.04, a, 0.7); ease(B.hips.rotation, 'z', mv ? s * 0.07 : 0, a); ease(B.hips.position, 'y', fig.rest.hips.y + (hit ? -0.16 : up ? 0.04 : 0) + Math.abs(c) * 0.04, a); ease(B.chest.rotation, 'x', e.dead ? 0.7 : up ? -0.24 : hit ? 0.52 : ts ? 0.1 : 0.05 + br * 0.02, up ? a * 0.6 : a * 1.5);
    const q = ts ? ((e.modeT - 0.6) / (e.hp <= 6 ? 0.32 : 0.42) + 8) % 2 : 9;
    for (const [n, z] of SIDES) { const th = ts && (z > 0 ? q < 1 : q >= 1 && q < 2), k = th ? (q % 1) : 0; ease(B['arm' + n].rotation, 'x', e.dead ? 0.1 : en ? -1.2 + Math.sin(t * 9 + z) * 0.2 : up ? -2.75 : hit ? -0.95 : ts ? (th ? (k > 0.6 ? -2.6 : -1.1) : -1.9) : -0.18 + s * 0.3 * z, up ? a : hit ? 0.4 : a * 1.8); ease(B['arm' + n].rotation, 'z', z * (up ? 0.3 : hit ? 0.25 : 0.46 + br * 0.03), a); ease(B['fore' + n].rotation, 'x', up ? -0.5 : hit ? -0.15 : -0.45 + br * 0.05, a); }
    B.crown.rotation.z = Math.sin(t * 1.4) * 0.04 - B.hips.rotation.z * 1.4; ease(B.crown.rotation, 'x', -B.chest.rotation.x * 0.5, a * 0.5); o.turn.position.x = en ? Math.sin(t * 50) * 0.05 : 0; eye.material.opacity = e.dead ? 0 : up ? 0.8 : 0.35; fig.flash(swell(e));
  } };
}

function toad() {
  const fig = figure(D.toad, { ink: 0.018 }), B = fig.bones, o = wrap(fig), rod = mesh([[cyl(0.13, 0.17, 1, 16), 0xff6a8a, [0.5, 0, 0], [0, 0, Math.PI / 2]]], shiny), tip = mesh([[sph(0.27, 20, 14), 0xff6a8a, [0, 0, 0], [0, 0, 0], [1.15, 0.85, 1]]], shiny), tongue = joint([0, 0.98, 0.35], rod, tip); o.root.add(tongue); let sq = 0, was = 'walk';
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.0); const a = 1 - Math.exp(-dt * 14), hop = e.mode === 'hop' || e.mode === 'enter', lick = e.mode === 'lick', puff = e.mode === 'puff', br = Math.sin(t * 2.4); if (was !== e.mode && (e.mode === 'rest' || was === 'enter')) sq = 1; was = e.mode; sq *= Math.exp(-dt * 7);
    const low = e.mode === 'squat' ? 0.24 : 0, y = 1 - sq * 0.3 * Math.cos((1 - sq) * 8) - low + (hop ? 0.1 : br * 0.018) - (e.dead ? 0.25 : 0); fig.root.scale.set(1 + (1 - y) * 0.55, y, 1 + (1 - y) * 0.55);
    const open = lick ? (e.modeT < 0.68 ? smooth(0.15, 0.6, e.modeT) * 0.32 : e.modeT < 1.5 ? 0.55 : 0.1) : puff && e.modeT > 0.5 ? 0.12 + Math.max(0, Math.sin((e.modeT - 0.6) / 0.34 * 6.28)) * 0.2 : e.dead ? 0.35 : 0; ease(B.jaw.rotation, 'x', open, a * 1.6); ease(B.head.rotation, 'x', -open * 0.7 + (hop ? -0.12 : 0), a); const sac = puff ? 1.13 + Math.sin(e.modeT * 18.5) * 0.06 : 1 + Math.max(0, br) * 0.03; for (const k of ['x', 'y', 'z']) ease(B.jaw.scale, k, sac, a);
    const v = hop ? Math.cos(Math.min(1, e.modeT / 0.95) * Math.PI) : 0; ease(B.hips.rotation, 'x', hop ? -v * 0.4 : 0, a);
    for (const [n] of SIDES) { ease(B['leg' + n].rotation, 'x', hop ? 0.75 + v * 0.35 : 0, a); ease(B['shin' + n].rotation, 'x', hop ? -0.55 - v * 0.3 : 0, a); ease(B['foot' + n].rotation, 'x', hop ? 0.7 : 0, a); ease(B['arm' + n].rotation, 'x', hop ? -0.65 + v * 0.5 : 0, a); ease(B['fore' + n].rotation, 'x', hop ? 0.4 : 0, a); }
    tongue.visible = e.tongue > 0.05; if (tongue.visible) { tongue.position.x = e.dir * 0.9; const l = Math.max(0.1, e.tongue); rod.scale.set(l * e.dir, 1, 1); tip.position.x = l * e.dir; } fig.flash(swell(e));
  } };
}

function spider() {
  const fig = figure(D.spider, { ink: 0.016 }), B = fig.bones, o = wrap(fig), line = new THREE.Mesh(cyl(0.022, 0.022, 14, 6), new THREE.MeshBasicMaterial({ color: 0xf4f0ff, transparent: true, opacity: 0.85 })), gem = halo(0x66e8ff, 2.6, 0.35); line.position.y = 8.6; o.root.add(line); gem.position.set(0, 0.9, -0.7); B.tail.add(gem); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.0); const a = 1 - Math.exp(-dt * 12), air = ['hang', 'shake', 'climb', 'enter'].includes(e.mode), drop = e.mode === 'drop', run = e.mode === 'scuttle', sp = Math.abs(e.vx); ph += dt * (run ? 5 + sp * 2.6 : 2); line.visible = air && !e.dead;
    ease(fig.root.rotation, 'x', air ? 0.35 : 0, a); fig.root.position.x = e.mode === 'shake' ? Math.sin(t * 70) * 0.08 : 0; ease(B.hips.position, 'y', fig.rest.hips.y + (e.mode === 'tired' ? -0.24 : e.mode === 'rest' ? -0.12 : run && e.modeT < 0.35 ? -0.18 : 0) + Math.sin(t * 2.5) * 0.02, a); ease(B.hips.rotation, 'x', e.mode === 'spit' ? -0.22 : 0, a); ease(B.tail.rotation, 'x', e.mode === 'spit' ? 0.35 : Math.sin(t * 2) * 0.05, a);
    for (let i = 0; i < 4; i++) for (const [n, z] of SIDES) { const p = ph + i * 1.7 + (z > 0 ? 0 : Math.PI), sw = Math.sin(p), lf = Math.max(0, Math.cos(p)), k = run ? 1 : 0.06, w = Math.sin(t * 3 + i * 1.3 + z); ease(B['a' + i + n].rotation, 'y', air || drop ? 0 : -sw * 0.34 * k * z, a * 1.6); ease(B['a' + i + n].rotation, 'z', z * (air ? -0.5 + w * 0.1 : drop ? 0.55 : e.mode === 'tired' ? 0.22 : lf * 0.35 * k), a * 1.6); ease(B['b' + i + n].rotation, 'z', z * (air ? -0.75 + w * 0.12 : drop ? 0.4 : e.dead ? -1.6 : -lf * 0.2 * k), a * 1.4); }
    for (const [n, z] of SIDES) B['fang' + n].rotation.x = e.mode === 'spit' ? -0.5 : Math.sin(t * 7 + z) * 0.12; gem.material.opacity = e.dead ? 0 : 0.3 + Math.sin(t * 3) * 0.08 + (e.mode === 'shake' ? 0.4 : 0); fig.flash(swell(e));
  } };
}

function griffin() {
  const fig = figure(D.griffin, { ink: 0.016 }), B = fig.bones, o = wrap(fig);
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.05); const a = 1 - Math.exp(-dt * 10), dive = e.mode === 'dive', gust = e.mode === 'gust', on = gust && e.modeT > 0.4 && e.modeT < 2.6, rest = gust && !on, fly = !gust && !e.dead, p = t * (on ? 13 : 8.5), aim = e.mode === 'aim', q = e.mode === 'quills' && e.modeT > 0.4;
    const f = e.dead ? -1 : aim ? 0.62 : dive ? -0.02 : on ? Math.sin(p) * 0.6 : rest ? -0.7 : Math.sin(p) * 0.62, g = e.dead ? -0.5 : aim ? 0.35 : dive ? 0.18 : on ? Math.sin(p - 0.8) * 0.5 : rest ? -0.35 : Math.sin(p - 0.95) * 0.5;
    for (const [n, z] of SIDES) { ease(B['w1' + n].rotation, 'z', z * f, fly || on ? 0.45 : a); ease(B['w2' + n].rotation, 'z', z * g, fly || on ? 0.45 : a); ease(B['w1' + n].rotation, 'y', z * (dive ? 0.55 : on ? -0.45 + Math.sin(p) * 0.3 : rest ? 0.85 : 0.1), a);
      ease(B['arm' + n].rotation, 'x', dive ? -0.95 : fly ? 0.35 : 0, a); ease(B['fore' + n].rotation, 'x', dive ? 0.45 : fly ? 0.7 : 0, a); ease(B['leg' + n].rotation, 'x', dive ? 0.9 : fly ? 0.5 : 0, a); ease(B['shin' + n].rotation, 'x', fly ? 0.35 : 0, a); ease(B['foot' + n].rotation, 'x', fly ? 0.6 : 0, a); }
    const pitch = dive ? THREE.MathUtils.clamp((e.y - (e.py ?? e.y)) / Math.max(dt, 0.001) * -0.05, -0.6, 0.75) : fly ? -0.12 : 0; e.py = e.y; ease(fig.root.rotation, 'x', aim ? -0.35 : pitch, a); ease(B.hips.position, 'y', fig.rest.hips.y + (fly ? -Math.sin(p) * 0.09 : 0), 0.4);
    ease(B.neck.rotation, 'x', aim ? -0.3 : dive ? 0.45 : on ? 0.35 : Math.sin(t * 2) * 0.05, a); ease(B.head.rotation, 'x', aim ? 0.35 : dive ? -0.35 : on ? -0.2 : 0.05, a); ease(B.jaw.rotation, 'x', aim || on || q || e.hitT > 0 ? 0.42 : 0.03, a); B.head.rotation.z = Math.sin(t * 1.7) * 0.06; for (let i = 0; i < 3; i++) { B['tail' + i].rotation.y = Math.sin(t * 2.6 - i * 0.8) * 0.28; B['tail' + i].rotation.x = Math.sin(t * 2 - i * 0.7) * 0.12; } fig.flash(swell(e));
  } };
}

function yeti() {
  const fig = figure(D.yeti, { ink: 0.018 }), B = fig.bones, o = wrap(fig), st = stars(3.2, 0.65, 0.085), snow = cel({ color: 0xf4f9ff }), held = new THREE.Mesh(sph(0.42, 20, 14), snow), r = new THREE.IcosahedronGeometry(1.12, 4), P = r.attributes.position; held.castShadow = true;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.05 * Math.sin(x * 6 + y * 3) * Math.sin(y * 7) + 0.035 * Math.sin(z * 11 + x * 5); P.setXYZ(i, x * k, y * k, z * k); } r.computeVertexNormals();
  const ball = joint([0, 1.05, 0], new THREE.Mesh(r, snow), mesh([-1, 1].flatMap((s) => [[sph(0.24, 14, 10), 0x5f86b8, [s * 0.5, 0.62, 0.72]], [sph(0.2, 14, 10), 0x5f86b8, [s * 0.45, -0.85, 0.5]], [sph(0.26, 14, 10), 0x7a6c88, [s * 0.98, 0.35, 0.3], [0, 0, 0], [0.6, 1, 1]]]))); ball.children[0].castShadow = true; ball.visible = false; held.position.set(0, -0.5, 0.1); B.handR.add(held); o.root.add(st, ball); let ph = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.88); const a = 1 - Math.exp(-dt * 11), roll = e.mode === 'roll' && !e.dead, th = e.mode === 'throw', pd = e.mode === 'pound', up = pd && e.modeT < 0.66, down = pd && !up && e.modeT < 1.5, curl = e.mode === 'curl', sn = e.mode === 'stun', air = e.mode === 'enter', mv = e.mode === 'walk'; ball.visible = roll; fig.root.visible = !roll; if (roll) ball.rotation.z -= dt * e.dir * 10; st.visible = sn && !e.dead; st.rotation.y = t * 5;
    ph += dt * (mv ? 2 + Math.abs(e.vx) * 1.7 : 1); const s = Math.sin(ph), c = Math.cos(ph), br = Math.sin(t * 2), low = curl ? 0.42 : down ? 0.24 : e.dead ? 0.35 : 0; walk(B, s, c, mv ? 0.55 : 0.04, a); if (low) for (const [n] of SIDES) { ease(B['leg' + n].rotation, 'x', -low * 2, a); ease(B['shin' + n].rotation, 'x', low * 3.4, a); }
    ease(B.hips.position, 'y', fig.rest.hips.y - low + Math.abs(c) * 0.05, a); ease(B.chest.rotation, 'x', curl ? 0.95 : up ? -0.22 : down ? 0.62 : sn ? 0.3 : e.dead ? 0.8 : 0.16 + br * 0.02, a); B.chest.rotation.y = mv ? s * 0.13 : 0; ease(B.head.rotation, 'x', sn ? 0.2 : -B.chest.rotation.x * 0.55, a); ease(B.head.rotation, 'z', sn ? Math.sin(t * 6) * 0.3 : 0, a); ease(B.head.rotation, 'y', -e.dir * 0.22, a);
    const k = th ? ((e.modeT - 0.5) / 0.62 + 1) % 1 : 0, wind = th && k > 0.35, fling = th && !wind; held.visible = th && wind && e.fired < (e.hp <= 8 ? 4 : 2);
    for (const [n, z] of SIDES) { const R = z < 0; ease(B['arm' + n].rotation, 'x', air || up ? -2.8 : down ? -0.85 : curl ? -1.1 : sn ? 0.1 : th && R ? (wind ? -2.7 : -0.6) : th ? -0.9 : -0.2 + s * z * -0.4, fling && R ? 0.5 : a * 1.3); ease(B['arm' + n].rotation, 'z', z * (curl ? -0.1 : up || air ? 0.25 : 0.34), a); ease(B['fore' + n].rotation, 'x', curl ? -1.2 : up ? -0.4 : -0.4, a); } fig.flash(swell(e));
  } };
}

function golem() {
  const fig = figure(D.golem, { ink: 0.018 }), B = fig.bones, o = wrap(fig), core = halo(0xffc040, 2.6, 0), hands = [0, 1].map(() => { const f = figure(D.fist, { ink: 0.016 }), g = joint([0, 0, 0], f.root), h = halo(0x3ff0d0, 2.2, 0); h.position.z = -0.9; g.add(h); return { f, g, h, px: null, py: 0 }; }); core.position.set(0, 0.05, 0.5); B.core.add(core); let k = 0, ph = 0;
  return { ...o, extras: hands.map((h) => h.g), update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 0.85); const a = 1 - Math.exp(-dt * 9), mv = e.mode === 'walk' && Math.abs(e.vx) > 0.1; ph += dt * 4.2; const s = Math.sin(ph), c = Math.cos(ph); walk(B, s, c, mv ? 0.4 : 0.02, a, 0.6); k += ((e.open || e.dead ? 1 : 0) - k) * (1 - Math.exp(-dt * 13));
    for (const [n, z] of SIDES) { B['door' + n].position.x = fig.rest['door' + n].x + z * k * 0.42; B['door' + n].position.z = fig.rest['door' + n].z + k * 0.08; } core.material.opacity = k * (0.75 + Math.sin(t * 14) * 0.15); B.core.scale.setScalar(0.82 + k * 0.3 + Math.sin(t * 9) * 0.03 * k);
    ease(B.hips.position, 'y', fig.rest.hips.y + (mv ? Math.abs(c) * 0.05 : Math.sin(t * 2) * 0.015) - (e.dead ? 0.3 : 0), a); ease(B.chest.rotation, 'x', e.dead ? 0.4 : e.mode === 'windup' ? -0.16 : e.mode === 'punch' ? 0.14 : e.mode === 'lift' ? -0.2 : e.mode === 'crush' ? 0.22 : 0.02, a); ease(B.chest.rotation, 'y', e.mode === 'punch' ? (e.modeT < 0.6 ? -0.25 : 0.25) : mv ? s * 0.08 : 0, a); ease(B.head.rotation, 'x', -B.chest.rotation.x * 0.7, a); ease(B.head.rotation, 'y', -e.dir * 0.3, a); fig.flash(swell(e));
    hands.forEach((h, i) => { const q = e.fists?.[i]; if (!q) return; if (h.px === null) { h.px = q.x; h.py = q.y; } h.g.visible = !e.dead; h.g.position.set(q.x, q.y, i ? 0.55 : -0.35); const crush = e.mode === 'lift' || e.mode === 'crush'; ease(h.g.rotation, 'y', crush ? (i ? -0.5 : 0.5) : e.dir * 1.45, a * 1.4); ease(h.g.rotation, 'x', crush ? 1.45 : 0, a * 1.4); const v = Math.hypot(q.x - h.px, q.y - h.py) / Math.max(dt, 0.001); h.px = q.x; h.py = q.y; h.h.material.opacity = Math.min(0.9, 0.2 + v * 0.05); h.h.scale.setScalar(1.4 + Math.min(1.6, v * 0.12)); h.f.flash(e.mode === 'windup' && Math.sin(t * 40) > 0.4 ? 0.3 : 0); });
  }, dispose() { fig.dispose(); hands.forEach((h) => h.f.dispose()); } };
}

// Points a figure along a direction in the side-on plane, turned a little toward the camera.
const F = new THREE.Vector3(), Up = new THREE.Vector3(), Rt = new THREE.Vector3(), M4 = new THREE.Matrix4();
const point = (o, x, y, s, z = 0.35) => { const l = Math.hypot(x, y) || 1; F.set(x / l, y / l, z).normalize(); Up.set(-y / l * s, x / l * s, 0); Rt.crossVectors(Up, F).normalize(); Up.crossVectors(F, Rt); M4.makeBasis(Rt, Up, F); o.quaternion.setFromRotationMatrix(M4); };
function wyrm() {
  const fig = figure(D.wyrm, { ink: 0.018 }), B = fig.bones, root = joint([0, 0, 0], joint([0, 0.6, 0], fig.root)), maw = halo(0xff8a20, 2.4, 0.3), links = [...Array(8)].map((_, i) => { const f = figure(D.link, { ink: 0.016 }), g = joint([0, 0, 0], f.root); g.scale.setScalar(1.08 - Math.max(0, i - 3) * 0.095); return { f, g }; }); fig.root.position.y = -0.7; maw.position.set(0, -0.2, 0.7); B.head.add(maw); const mid = root.children[0]; let open = 0;
  return { root, extras: links.map((l) => l.g), update(e, t, dt, w) {
    const at = (i) => w.wyrmAt(e, i), s = e.dir || 1, rear = e.mode === 'rear', leap = e.mode === 'leap', fl = w.arena.floor; root.children[0].visible = rear || leap || e.dead;
    if (rear) point(mid, s, -0.12 + Math.sin(t * 2.4) * 0.12, s); else if (leap) { const p = at(0), q = at(0.6); point(mid, p.x - q.x || s, p.y - q.y, s); }
    const spit = rear && e.modeT > 0.6 && e.modeT < 3; open += ((e.dead ? 0.5 : leap ? 0.5 : spit ? 0.2 + Math.max(0, Math.sin((e.modeT - 0.8) / 0.45 * 6.28 + 1)) * 0.45 : 0.08) - open) * (1 - Math.exp(-dt * 13)); B.jaw.rotation.x = open; B.head.rotation.x = -open * 0.35; maw.material.opacity = Math.min(0.9, 0.15 + open * 1.1); fig.flash(swell(e));
    links.forEach((l, i) => { const p = at(i + 1), q = at(i + 0.4), r = at(i + 1.6); l.g.visible = (rear || leap) && !e.dead && p.y > fl - 1.3; if (!l.g.visible) return; l.g.position.set(p.x, p.y + 0.6, 0); point(l.g, q.x - r.x || s * 0.01, q.y - r.y, s); l.f.flash(e.hitT > 0 ? 0.5 : 0); });
  }, dispose() { fig.dispose(); links.forEach((l) => l.f.dispose()); } };
}

function dragon() {
  const fig = figure(D.dragon, { ink: 0.02 }), B = fig.bones, o = wrap(fig), maw = halo(0xff7a20, 2, 0); maw.position.set(0, -0.12, 0.72); B.head.add(maw); let open = 0;
  return { ...o, update(e, t, dt) {
    turnTo(o.turn, e.dir, dt, 1.12); const fly = e.mode === 'fly' || e.mode === 'enter', dead = e.dead, hurt = !dead && e.hitT > 0.02, cr = e.mode === 'crouch', a = 1 - Math.exp(-dt * 9), p = t * 8.5, breath = Math.sin(t * 2);
    const f = dead ? -1.1 : fly ? Math.sin(p) * 0.7 : cr ? -0.45 : -0.12 + breath * 0.05, g = dead ? -0.5 : fly ? Math.sin(p - 0.9) * 0.5 : cr ? -0.5 : -0.3; for (const [n, z] of SIDES) { ease(B['w1' + n].rotation, 'z', z * f, fly ? 0.5 : a); ease(B['w2' + n].rotation, 'z', z * g, fly ? 0.5 : a); ease(B['w1' + n].rotation, 'y', z * (fly ? 0.15 : 0.75), a); ease(B['leg' + n].rotation, 'x', fly ? 0.75 : cr ? -0.35 : 0, a); ease(B['shin' + n].rotation, 'x', fly ? 0.5 : cr ? 0.55 : 0, a); ease(B['arm' + n].rotation, 'x', fly ? 0.4 : hurt ? -0.7 : breath * 0.06, a); ease(B['fore' + n].rotation, 'x', -0.1 + breath * 0.05, a); }
    const want = e.mode === 'perch' && e.modeT > 0.6 ? 0.18 + 0.42 * Math.max(0, Math.sin(e.modeT * 6)) : fly ? 0.35 : 0.04; open += ((hurt || dead ? 0.6 : want) - open) * (1 - Math.exp(-dt * 12)); B.jaw.rotation.x = open; maw.material.opacity = dead ? 0 : Math.min(0.9, open * 1.6);
    const dip = dead ? 0.55 : hurt ? -0.28 : e.mode === 'perch' ? 0.16 + open * 0.12 : cr ? 0.3 : fly ? 0.14 : 0; for (let i = 0; i < 4; i++) { ease(B['neck' + i].rotation, 'x', dip * (i < 2 ? 1.1 : 0.5) + Math.sin(t * 2 - i * 0.6) * 0.03, a); B['neck' + i].rotation.y = Math.sin(t * 1.3 - i * 0.5) * 0.05; } ease(B.head.rotation, 'x', (dead ? 0.2 : -dip * 2.6) - open * 0.2, a);
    for (let i = 0; i < 6; i++) { B['tail' + i].rotation.y = Math.sin(t * 2.1 - i * 0.65) * (0.09 + i * 0.025); ease(B['tail' + i].rotation, 'x', fly ? Math.sin(t * 4 - i * 0.6) * 0.09 - 0.05 : i > 3 ? 0.05 : 0, a); }
    ease(B.hips.position, 'y', fig.rest.hips.y + (cr ? -0.2 : fly ? 0.1 : breath * 0.015), a); ease(B.hips.rotation, 'x', fly ? 0.18 : cr ? 0.12 : 0, a); o.turn.position.x = hurt ? Math.sin(t * 70) * 0.07 : 0; o.turn.rotation.z = dead ? Math.min(0.9, e.deadT * 1.1) * -e.dir : 0; fig.flash(e.hitT > 0 ? 0.8 : dead ? Math.min(1, e.deadT / 2) : 0);
  } };
}

const grown = (m, k) => { const root = joint([0, 0, 0], m.root); m.root.scale.setScalar(k); return { ...m, root }; };
const MAKE = { treant: () => grown(treant(), 0.86), toad, spider, griffin, yeti, golem, wyrm, dragon };
// Normally everything is loaded long before the arena; if not, the figure steps in as soon as it is.
export function makeBoss(type) {
  if (NEED[type].every((n) => D[n])) return MAKE[type]();
  const root = joint([0, 0, 0]), o = { root, extras: [], update(...q) { if (!o.m) { if (!NEED[type].every((n) => D[n])) return; o.m = MAKE[type](); root.add(o.m.root); o.extras.push(...(o.m.extras || [])); root.parent?.add(...o.extras); } o.m.update(...q); }, dispose() { o.m?.dispose(); } };
  loadBosses(); return o;
}
