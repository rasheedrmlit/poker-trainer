// Malik in motion. The figure is sculpted in tools/hero.mjs.
import * as THREE from 'three';
import data from './models/hero.js';
import { figure, Ribbon, ease } from './toon.js';
import * as faces from './faces.js';
import { WEAPON } from './sim.js';
import { makeSign } from './props.js';
import { cyl, tor, sph, mesh, joint, halo, shiny } from './kit.js';

export function makeHero() {
  const fig = figure(data, { faceTex: faces.hero('calm') }), B = fig.bones, moods = Object.fromEntries(['calm', 'blink', 'run', 'shout', 'hurt', 'happy'].map((m) => [m, faces.hero(m)]));
  const turn = joint([0, 0, 0], fig.root), root = joint([0, 0, 0], turn);
  const tails = [new Ribbon({ n: 13, len: 0.95, w: 0.075, color: 0xe0303a, taper: 0.75 }), new Ribbon({ n: 11, len: 0.72, w: 0.062, color: 0xc42233, taper: 0.7 })];

  const yo = joint([0, 0, 0], mesh([[cyl(0.2, 0.2, 0.05, 40), 0xe8283c, [0, 0, 0.07], [Math.PI / 2, 0, 0]], [cyl(0.2, 0.2, 0.05, 40), 0xe8283c, [0, 0, -0.07], [Math.PI / 2, 0, 0]], [cyl(0.06, 0.06, 0.14, 24), 0xffffff, [0, 0, 0], [Math.PI / 2, 0, 0]], [tor(0.19, 0.022, 6.2832, 40), 0xfff3dc, [0, 0, 0.09]], [tor(0.19, 0.022, 6.2832, 40), 0xfff3dc, [0, 0, -0.09]]], shiny), new THREE.Mesh(tor(0.115, 0.02, 4.4, 36), new THREE.MeshBasicMaterial({ color: 0xfff0a0, toneMapped: false })), new THREE.Mesh(sph(0.045), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  yo.children[1].position.z = yo.children[2].position.z = 0.1;
  const grip = new THREE.Vector3(), reel = new THREE.Vector3(), cord = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const yoGlow = halo(0xffa030, 1.5, 0.45), string = new THREE.Mesh(cyl(0.012, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, toneMapped: false }));
  const aura = halo(0xffb030, 2.6, 0); aura.position.set(0, 0.95, -0.5); root.add(aura);
  const signs = {}, orbit = joint([0, 0, 0]); let shown = null; // the held power circles him as a small sign

  const S = { phase: 0, face: 1, squash: 0, blink: 2, was: true, hair: 0, hv: 0, py: 0 }, anchor = new THREE.Vector3(), wind = new THREE.Vector3(), side = new THREE.Vector3();
  function update(p, t, dt, world) {
    const a = 1 - Math.exp(-dt * 17), slow = 1 - Math.exp(-dt * 9), st = world?.state || 'play', dying = st === 'dying', won = st === 'won';
    S.face += (p.dir - S.face) * (1 - Math.exp(-dt * 15));
    turn.rotation.y = won || dying ? turn.rotation.y * (1 - slow) : S.face * (p.pose ? 1 : 1.0);
    const sp = Math.min(1, Math.abs(p.vx) / 8), air = !p.ground; S.phase += dt * (4 + Math.abs(p.vx) * 1.5);
    if (p.ground && !S.was) S.squash = 1; S.was = p.ground; S.squash *= Math.exp(-dt * 9);
    const s = Math.sin(S.phase), c = Math.cos(S.phase), br = Math.sin(t * 2.2);
    // pose: per side [leg, shin, foot, arm.x, arm.z, fore, hand], then trunk
    let L, R, T; // T: hips y, hips pitch, chest pitch, chest yaw, head pitch
    if (dying) { L = [-0.5, 0.9, 0.3, -2.5, 0.6, -0.5, 0]; R = [0.35, 0.7, 0.3, -2.7, 0.6, -0.4, 0]; T = [0, -0.15, -0.3, 0, -0.35]; }
    else if (won) { const h = Math.max(0, Math.sin(t * 6)); L = [-0.12 - h * 0.5, 0.2 + h * 0.9, 0.2, 0.25, 0.55, -1.5, 0]; R = [0.06, 0.1 + h * 0.5, 0.1, -2.95, 0.12, -0.25 - h * 0.3, 0]; T = [h * 0.13, 0, -0.08, -0.12, -0.1]; }
    else if (p.hurtT > 0) { L = [-0.9, 0.9, 0.2, -0.9, 1.0, -0.8, 0]; R = [-0.5, 0.6, 0.2, -0.7, 1.0, -0.8, 0]; T = [0, -0.35, -0.3, 0, 0.35]; }
    else if (air) { if (p.vy > 0) { L = [-1.45, 1.75, 0.35, 0.95, 0.4, -0.9, 0]; R = [0.42, 0.85, 0.6, -2.35, 0.3, -0.45, 0]; T = [0, 0.1, 0.05, 0.25, -0.12]; } else { L = [-0.95, 0.9, 0.1, -0.5, 1.25, -0.6, 0.2]; R = [0.15, 0.95, 0.35, 0.35, 1.2, -0.7, 0.2]; T = [0, 0.18, 0.1, -0.15, 0.2]; } }
    else if (sp > 0.05) {
      const k = 0.5 + sp * 0.55, q = (sn, cs) => [-sn * k - 0.12 * sp, 0.2 + Math.max(0, -cs + 0.2) * 1.45 * sp, 0.15 + Math.max(0, -sn) * 0.5 * sp], w = (sn) => [sn * (0.5 + sp * 0.65), 0.14 + sp * 0.06, -0.55 - sp * 1.05 - sn * 0.2, 0];
      L = [...q(s, c), ...w(s)]; R = [...q(-s, -c), ...w(-s)]; T = [Math.abs(c) * 0.075 * sp - 0.035 * sp, 0.1 + sp * 0.14, 0.04 + sp * 0.12, s * 0.3 * k, -0.16 * sp];
    } else { const q = p.pose ? 1 : 0.6; L = [-0.1 * q, 0.12, 0, 0.12 + br * 0.03, 0.2, -0.35, 0]; R = [0.1 * q, 0.14, -0.06, 0.1 - br * 0.03, 0.2, -0.5, 0]; T = [-0.012 + br * 0.006, 0, 0.03 + br * 0.018, 0.1, -0.02]; }
    const dash = p.dashT > 0, pd = p.pound || 0, tip = 1 - Math.exp(-dt * 30);
    if (p.hurtT <= 0 && !dying && !won) {
      if (dash) { L = [-0.55, 0.5, 0.4, 1.35, 0.35, -0.3, 0]; R = [0.95, 0.35, 0.7, 1.35, 0.35, -0.3, 0]; T = [-0.12, 0.42, 0.42, 0, -0.62]; }
      else if (pd > 0.14) { L = [-2.0, 2.2, 0.3, -2.7, 0.35, -0.5, 0]; R = [-1.8, 2.1, 0.3, -2.7, 0.35, -0.5, 0]; T = [0, 0.1, 0.35, 0, 0.2]; }
      else if (pd) { L = [-2.1, 2.3, 0.3, -0.9, 0.3, -1.6, 0]; R = [-2.1, 2.3, 0.3, -0.9, 0.3, -1.6, 0]; T = [0.1, 0, 0.7, 0, 0.4]; }
      else if (p.slide) { L = [-1.15, 1.5, 0.2, -2.3, 0.15, -0.5, 0]; R = [-0.35, 1.0, 0.3, 0.5, 0.75, -0.7, 0]; T = [0, -0.08, -0.12, -0.35, 0.3]; }
      if (dash || p.slide) S.face = p.slide ? S.face + (p.slide - S.face) * tip : p.dir;
    }
    const roll = pd && pd <= 0.14 ? pd / 0.14 * 6.2832 : 0; fig.root.rotation.x = roll; fig.root.position.y = roll ? 0.75 * (1 - Math.cos(roll)) : 0; fig.root.position.z = roll ? -0.75 * Math.sin(roll) : 0;
    const sq = S.squash; L[0] -= sq * 0.75; L[1] += sq * 1.3; L[2] -= sq * 0.5; R[0] -= sq * 0.6; R[1] += sq * 1.2; R[2] -= sq * 0.5; T[0] -= sq * 0.14; T[2] += sq * 0.3;
    for (const [n, q, z] of [['L', L, 1], ['R', R, -1]]) { ease(B['leg' + n].rotation, 'x', q[0], a); ease(B['shin' + n].rotation, 'x', q[1], a); ease(B['foot' + n].rotation, 'x', q[2], a); ease(B['arm' + n].rotation, 'x', q[3], a); ease(B['arm' + n].rotation, 'z', q[4] * z, a); ease(B['fore' + n].rotation, 'x', q[5], a); ease(B['hand' + n].rotation, 'z', q[6] * z, a); B['leg' + n].rotation.z = 0.05 * z * (1 - sp); }
    ease(B.hips.position, 'y', fig.rest.hips.y + T[0], a); ease(B.hips.rotation, 'x', T[1], a); ease(B.chest.rotation, 'x', T[2], a); ease(B.chest.rotation, 'y', T[3], a); B.hips.rotation.y = -B.chest.rotation.y * 0.45; ease(B.head.rotation, 'x', T[4], a);
    ease(B.head.rotation, 'y', won || dying ? 0 : p.pose ? -0.35 : (sp < 0.05 && !air ? Math.sin(t * 0.6) * 0.25 : 0) - S.face * 0.28 - B.chest.rotation.y * 0.6, slow);
    // yo-yo throw drives the right arm through a full whip
    const y = p.yo, on = !!y, spin = on && y.n === 2; fig.root.rotation.y = spin ? Math.min(1, y.t / y.len) * 12.5664 * y.dir : 0;
    if (spin) { B.armR.rotation.set(-1.5, 0, -0.5); B.foreR.rotation.x = -0.05; B.armL.rotation.set(0.4, 0, 1.2); B.legL.rotation.x = -0.5; B.shinL.rotation.x = 0.9; B.head.rotation.y = 0; }
    else if (on) { const k = Math.sin(Math.min(1, y.t / y.len) * Math.PI); B.armR.rotation.set(-1.5 - 0.12 * k, 0, -0.12); B.foreR.rotation.x = -0.75 * (1 - k); B.chest.rotation.y = 0.62 * k; B.armL.rotation.x = 0.7 * k; B.head.rotation.y = -0.45 * k - S.face * 0.2; }
    // a shot without the yo-yo out: arm straight, palm open
    else if (p.shotT > 0) { const k = p.shotT / 0.18; B.armR.rotation.set(-1.62, 0, -0.08); B.foreR.rotation.x = -0.55 * k; B.chest.rotation.y = 0.35 + 0.15 * k; }
    // hair lags behind the head
    const want = -p.vx * S.face * 0.035 + (p.vy || 0) * -0.012; S.hv += ((want - S.hair) * 130 - S.hv * 11) * Math.min(dt, 0.03); S.hair += S.hv * Math.min(dt, 0.03); B.hair.rotation.x = Math.max(-0.4, Math.min(0.4, S.hair)); B.hair.position.y = fig.rest.hair.y + Math.max(-0.03, Math.min(0.04, -(p.vy || 0) * 0.003));

    S.blink -= dt; if (S.blink < -0.11) S.blink = 1.8 + Math.random() * 3;
    fig.face.material.uniforms.map.value = moods[won ? 'happy' : dying || p.hurtT > 0 ? 'hurt' : on || p.shotT > 0 ? 'shout' : S.blink < 0 ? 'blink' : air || sp > 0.4 ? 'run' : 'calm']; fig.flash(p.hurtT > 0.12 ? 0.7 : 0);
    root.position.set(p.x, p.y, p.z || 0); root.visible = !(p.inv > 0 && p.hurtT <= 0 && !dash && !dying && !won && Math.floor(t * 14) % 2); for (const r of tails) r.root.visible = root.visible;
    const W = WEAPON[p.power]; aura.material.opacity = W && !p.pose ? 0.34 + Math.sin(t * 6) * 0.08 : 0; orbit.visible = !!W && !p.pose && root.visible;
    if (W && shown !== p.power) { shown = p.power; aura.material.color.set(W.color); orbit.clear(); orbit.add(signs[shown] ||= makeSign(shown, 0.5)); }
    if (orbit.visible) { orbit.position.set(p.x + Math.sin(t * 2.6) * 0.72, p.y + 1.95 + Math.sin(t * 3.7) * 0.1, Math.cos(t * 2.6) * 0.5); orbit.rotation.y = Math.sin(t * 3) * 0.6; orbit.scale.setScalar(1 + (p.shotT || 0) * 2.2); }
    root.scale.setScalar(p.scale || 1.06); root.updateMatrixWorld(true);
    // the yo-yo: out on its cord, circling him flat on the third throw, or hanging from his hand
    yo.visible = string.visible = root.visible; yoGlow.visible = on && root.visible;
    if (on) {
      const w = world.yoyoPos(), k = Math.min(1, y.t / y.len), a = k * Math.PI * 4, r = 2.3 * Math.min(1, k * 6, (1 - k) * 6);
      if (spin) { grip.set(p.x, p.y + 1, 0); reel.set(p.x + y.dir * Math.cos(a) * r, p.y + 0.95 + Math.sin(a * 0.5) * 0.12, Math.sin(a) * r); } else { B.handR.getWorldPosition(grip); reel.set(w.x, w.y, 0.35); }
      yo.scale.setScalar(1.55); yo.rotation.x = spin ? -0.9 : 0; yo.rotation.z -= dt * 38 * y.dir; yoGlow.position.copy(reel); yoGlow.material.color.set(WEAPON[p.power]?.color || 0xffa030);
    } else {
      B.handR.getWorldPosition(grip); reel.set(grip.x - p.vx * 0.012 + Math.sin(t * 2.2) * 0.03, grip.y - 0.3 + Math.sin(t * 2.2) * 0.02, grip.z + 0.12);
      yo.scale.setScalar(0.85); yo.rotation.x = 0; yo.rotation.z = Math.sin(t * 2.2) * 0.5;
    }
    yo.position.copy(reel); cord.subVectors(reel, grip); string.position.copy(grip).addScaledVector(cord, 0.5); string.scale.set(on ? 2 : 1, Math.max(0.02, cord.length()), on ? 2 : 1); string.quaternion.setFromUnitVectors(UP, cord.normalize());
    tails.forEach((r, i) => { r.root.scale.setScalar(1); anchor.set(0.05 - i * 0.045, 0.245, -0.135).applyMatrix4(B.chest.matrixWorld); const f = S.face; wind.set(-p.vx * 2.2 - f * (p.pose ? 13 : 2.6), 1.2 + sp * 4 - (p.vy || 0) * 0.35 + (p.pose ? 4 : 0), (p.pose ? 1 : -1)); r.update(anchor, wind, dt, t, side.set(0.15, 0.75, 0.65), i * 2, p.pose || won || dying ? 0 : f); });
  }
  yo.visible = string.visible = yoGlow.visible = false;
  return { root, extras: [yo, string, yoGlow, orbit, ...tails.map((r) => r.root)], update };
}
