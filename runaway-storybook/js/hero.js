// Malik: twists with a fade, marigold hoodie, red high-tops, comet yo-yo.
import * as THREE from 'three';
import { sph, dome, box, cap, cyl, tor, mesh, joint, rng, halo, clay, shiny, glow } from './kit.js';

const SKIN = 0x8f5633, SKIN_D = 0x7a4725, HAIR = 0x1c1310, HAIR_L = 0x34231b, FADE = 0x4a2d1d;
const HOOD = 0xffb21a, HOOD_D = 0xe08a08, JEAN = 0x2c4a9e, JEAN_D = 0x223a80, SHOE = 0xe2352f, WHITE = 0xfff8ec;

function grin(r, d) { // half-moon smile
  const s = new THREE.Shape(); s.moveTo(-r, 0); s.quadraticCurveTo(0, -r * 0.12, r, 0); s.bezierCurveTo(r * 0.9, -r * 1.15, -r * 0.9, -r * 1.15, -r, 0);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 14 });
}

function hair() {
  const parts = [
    [dome(0.352, Math.PI * 0.6), FADE, [0, 0.0, -0.035], [-0.42, 0, 0], [1.0, 1, 1]],
    [dome(0.368, Math.PI * 0.42), HAIR, [0, 0.03, -0.02], [-0.22, 0, 0], [1, 1, 1]],
  ];
  const r = rng(11), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const N = 46;
  for (let i = 0; i < N; i++) { // twists spiral out from the crown
    const th = Math.acos(1 - (i + 0.5) / N * 0.62), ph = i * 2.39996;
    v.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.2);
    const p = v.clone().multiplyScalar(0.385);
    const lean = v.clone().add(new THREE.Vector3((r() - 0.5) * 0.7, 0.25, (r() - 0.5) * 0.7 + 0.12)).normalize();
    e.setFromQuaternion(q.setFromUnitVectors(up, lean));
    const len = 0.07 + r() * 0.05;
    parts.push([cap(0.043, len, 7), i % 3 ? HAIR : HAIR_L, [p.x, p.y + 0.03, p.z - 0.02], [e.x, e.y, e.z]]);
    const t = p.clone().addScaledVector(lean, len * 0.75);
    parts.push([sph(0.038, 7, 5), HAIR_L, [t.x, t.y + 0.03, t.z - 0.02]]);
  }
  return parts;
}

export function makeHero() {
  const head = joint([0, 0.6, 0.02],
    mesh([
      [sph(0.345, 30, 22), SKIN, [0, 0.0, 0], [0, 0, 0], [1, 0.98, 0.96]],
      [sph(0.29, 26, 18), SKIN, [0, -0.1, 0.03], [0, 0, 0], [1.03, 0.88, 0.98]],
      ...[-1, 1].flatMap((s) => [
        [sph(0.085, 14, 10), SKIN, [s * 0.34, -0.03, -0.01], [0, s * 0.3, 0], [0.55, 1, 0.8]],
        [sph(0.05, 10, 8), SKIN_D, [s * 0.362, -0.03, 0.015], [0, 0, 0], [0.5, 1, 0.8]],
        [cap(0.02, 0.1, 8), HAIR, [s * 0.135, 0.16, 0.318], [0.1, s * 0.35, Math.PI / 2 - s * 0.14]],
        [sph(0.05, 10, 8), 0xa05a38, [s * 0.2, -0.1, 0.275], [0, 0, 0], [1, 0.7, 0.35]],
      ]),
      [sph(0.05, 14, 10), SKIN_D, [0, -0.055, 0.345], [0, 0, 0], [1.15, 0.8, 0.8]],
      [cyl(0.12, 0.14, 0.14), SKIN_D, [0, -0.33, -0.02]],
    ]),
    mesh(hair()),
  );
  const mouth = mesh([
    [grin(0.088, 0.03), 0x4a1712, [0, -0.135, 0.29], [0.18, 0, 0]],
    [grin(0.05, 0.03), 0xe0606a, [0, -0.178, 0.2885], [0.18, 0, 0], [1, 0.6, 1]],
    [box(0.142, 0.026, 0.03, 0.008), 0xffffff, [0, -0.15, 0.3075], [0.18, 0, 0]],
  ], clay, false);
  const wow = mesh([[sph(0.05, 14, 10), 0x4a1f14, [0, -0.17, 0.302], [0, 0, 0], [0.9, 1.15, 0.4]]], clay, false);
  const eyes = joint([0, 0, 0], mesh([-1, 1].flatMap((s) => [
    [sph(0.085, 18, 14), 0xffffff, [s * 0.135, 0.035, 0.296], [0, s * 0.35, 0], [0.86, 1.12, 0.42]],
    [sph(0.052, 14, 10), 0x4b2410, [s * 0.13, 0.03, 0.328], [0, s * 0.3, 0], [0.9, 1.1, 0.34]],
    [sph(0.03, 10, 8), 0x120805, [s * 0.128, 0.03, 0.342], [0, s * 0.3, 0], [0.9, 1.1, 0.3]],
  ]), shiny, false), mesh([-1, 1].map((s) => [sph(0.017, 8, 6), 0xffffff, [s * 0.128 + 0.02, 0.06, 0.352]]), glow, false));
  const lids = mesh([-1, 1].map((s) => [sph(0.09, 14, 10), SKIN, [s * 0.135, 0.035, 0.29], [0, s * 0.35, 0], [0.9, 1.0, 0.42]]).concat([-1, 1].map((s) => [cap(0.012, 0.1, 6), HAIR, [s * 0.137, 0.0, 0.33], [0, s * 0.35, Math.PI / 2 + s * 0.12]])), clay, false);
  head.add(mouth, wow, eyes, lids);

  const torso = mesh([
    [cap(0.235, 0.2, 22), HOOD, [0, 0.21, 0], [0, 0, 0], [1.02, 1, 0.84]],
    [tor(0.2, 0.05), HOOD_D, [0, 0.0, 0], [Math.PI / 2, 0, 0], [1.02, 0.86, 1]],
    [tor(0.165, 0.07), HOOD_D, [0, 0.42, -0.02], [Math.PI / 2 - 0.25, 0, 0]],
    [sph(0.17, 16, 12), HOOD, [0, 0.36, -0.19], [0.5, 0, 0], [1.1, 0.85, 0.5]],
    [box(0.25, 0.13, 0.06, 0.03), HOOD_D, [0, 0.09, 0.185], [-0.1, 0, 0]],
    [cap(0.012, 0.11, 6), WHITE, [-0.06, 0.3, 0.208], [-0.15, 0, 0.05]],
    [cap(0.012, 0.09, 6), WHITE, [0.06, 0.31, 0.208], [-0.15, 0, -0.05]],
    // backpack with a story page poking out
    [box(0.33, 0.38, 0.17, 0.07), 0xc42a3b, [0, 0.2, -0.29]], [box(0.24, 0.16, 0.08, 0.03), 0x9c1f30, [0, 0.12, -0.385]],
    [box(0.2, 0.2, 0.02, 0.005), 0xfff2cf, [0.05, 0.42, -0.28], [0, 0, -0.2]],
    [cap(0.027, 0.3, 8), 0x9c1f30, [-0.15, 0.27, 0.165], [-0.12, 0, 0.06]], [cap(0.027, 0.3, 8), 0x9c1f30, [0.15, 0.27, 0.165], [-0.12, 0, -0.06]],
  ]);

  const arm = (s) => {
    const hand = joint([0, -0.2, 0], mesh([
      [sph(0.078, 14, 10), SKIN, [0, -0.045, 0]], [cap(0.026, 0.045, 8), SKIN, [-s * 0.03, -0.04, 0.06], [0.7, 0, 0]],
      [cap(0.024, 0.03, 8), SKIN_D, [0, -0.1, 0.01], [0, 0, Math.PI / 2]],
    ]));
    const fore = joint([0, -0.2, 0], mesh([[cap(0.075, 0.12), HOOD, [0, -0.08, 0]], [tor(0.062, 0.027), HOOD_D, [0, -0.165, 0], [Math.PI / 2, 0, 0]]]), hand);
    const up = joint([s * 0.255, 0.35, 0], mesh([[cap(0.083, 0.14), HOOD, [0, -0.09, 0]]]), fore);
    return { up, fore, hand };
  };
  const leg = (s) => {
    const foot = joint([0, -0.24, 0], mesh([
      [box(0.17, 0.17, 0.19, 0.06), SHOE, [0, 0.03, -0.01]], [box(0.18, 0.12, 0.32, 0.055), SHOE, [0, -0.015, 0.055]],
      [box(0.195, 0.05, 0.345, 0.022), WHITE, [0, -0.07, 0.055]], [sph(0.086, 14, 10), WHITE, [0, -0.03, 0.155], [0, 0, 0], [1, 0.62, 0.72]],
      ...[0, 1, 2].map((i) => [cap(0.011, 0.07, 6), WHITE, [0, 0.055 + i * 0.03, 0.125 - i * 0.02], [0, 0, Math.PI / 2]]),
      [sph(0.035, 10, 8), WHITE, [s * 0.087, 0.045, 0], [0, 0, 0], [0.25, 1, 1]],
    ]));
    const shin = joint([0, -0.24, 0], mesh([[cap(0.088, 0.13), JEAN, [0, -0.07, 0]], [tor(0.08, 0.028), JEAN_D, [0, -0.16, 0], [Math.PI / 2, 0, 0]]]), foot);
    const thigh = joint([s * 0.115, 0.02, 0], mesh([[cap(0.102, 0.16), JEAN, [0, -0.1, 0]]]), shin);
    return { thigh, shin, foot };
  };
  const L = arm(1), R = arm(-1), LL = leg(1), RL = leg(-1);
  const chest = joint([0, 0.02, 0], torso, head, L.up, R.up);
  const hips = joint([0, 0.57, 0], mesh([[sph(0.2, 16, 12), JEAN, [0, 0.0, 0], [0, 0, 0], [1.05, 0.7, 0.85]]]), chest, LL.thigh, RL.thigh);
  const turn = joint([0, 0, 0], hips), root = joint([0, 0, 0], turn);

  // yo-yo lives beside the hero so it can fly in world space
  const yo = joint([0, 0, 0], mesh([
    [cyl(0.21, 0.17, 0.09, 24), 0xff5a1f, [0, 0, 0.075], [Math.PI / 2, 0, 0]], [cyl(0.17, 0.21, 0.09, 24), 0xff5a1f, [0, 0, -0.075], [Math.PI / 2, 0, 0]],
    [cyl(0.07, 0.07, 0.14), 0xffffff, [0, 0, 0], [Math.PI / 2, 0, 0]], [tor(0.15, 0.022), 0xffd34d, [0, 0, 0.12]],
    ...[0, 1, 2, 3, 4].map((i) => [cap(0.02, 0.08, 6), 0xfff3b0, [Math.sin(i * 1.2566) * 0.06, Math.cos(i * 1.2566) * 0.06, 0.125], [0, 0, -i * 1.2566]]),
  ], shiny));
  const yoGlow = halo(0xffa030, 1.5, 0.75);
  const string = new THREE.Mesh(cyl(0.016, 0.016, 1, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  const aura = halo(0xffc040, 2.8, 0); aura.position.set(0, 0.9, -0.4); root.add(aura);

  const S = { phase: 0, face: 1, squash: 0, blink: 2, was: true };
  const lerp = (o, k, v, a) => { o[k] += (v - o[k]) * a; };

  function update(p, t, dt, world) {
    const a = 1 - Math.exp(-dt * 18), slow = 1 - Math.exp(-dt * 10);
    const st = world?.state || 'play', dying = st === 'dying', won = st === 'won';
    S.face += (p.dir - S.face) * (1 - Math.exp(-dt * 16));
    turn.rotation.y = won ? turn.rotation.y * (1 - slow) : dying ? turn.rotation.y * (1 - slow) : S.face * 1.12;
    const sp = Math.abs(p.vx) / 8, air = !p.ground;
    S.phase += dt * (5 + Math.abs(p.vx) * 1.75);
    if (p.ground && !S.was) S.squash = 0.2; S.was = p.ground;
    S.squash *= Math.exp(-dt * 11);
    const stretch = air ? Math.max(-0.05, Math.min(0.1, p.vy * 0.006)) : 0;
    root.scale.set(1 + S.squash * 0.6 - stretch * 0.5, 1 - S.squash + stretch, 1 + S.squash * 0.6 - stretch * 0.5);

    // pose targets: [thigh, shin] × 2, [upper arm x, z, fore] × 2, lean, bob, head pitch
    let q;
    const s = Math.sin(S.phase), c = Math.cos(S.phase), br = Math.sin(t * 2.4);
    if (dying) q = [-0.5, 0.7, 0.4, 0.8, -2.8, 0.5, -0.3, -2.8, 0.5, -0.3, -0.2, 0, -0.3];
    else if (won) { const h = Math.abs(Math.sin(t * 5)); q = [-0.1 - h * 0.4, h * 0.8, -0.05, h * 0.5, -2.9, 0.35, -0.2, -2.7 + Math.sin(t * 10) * 0.2, 0.35, -0.3, 0, h * 0.16, -0.12]; }
    else if (p.hurtT > 0) q = [-0.7, 0.5, -0.4, 0.4, -1.4, 0.9, -0.5, -1.4, 0.9, -0.5, -0.45, 0, -0.2];
    else if (air) q = p.vy > 0 ? [-1.25, 1.35, 0.35, 0.9, 0.6, 0.35, -0.7, -2.7, 0.15, -0.25, 0.08, 0, -0.18] : [-0.75, 0.5, 0.25, 0.75, -1.9, 1.0, -0.4, -1.7, 1.0, -0.4, 0.12, 0, 0.18];
    else if (sp > 0.06) {
      const k = 0.45 + sp * 0.6;
      q = [-s * k, Math.max(0, -c) * 1.5 * sp + 0.15, s * k, Math.max(0, c) * 1.5 * sp + 0.15, s * k * 1.15, 0.16, -1.25 * sp - 0.2, -s * k * 1.15, 0.16, -1.25 * sp - 0.2, 0.1 + sp * 0.2, Math.abs(c) * 0.07 * sp, -0.08 * sp];
    } else q = [-0.04, 0.06, 0.04, 0.06, 0.1 + br * 0.04, 0.17, -0.3, 0.1 - br * 0.04, 0.17, -0.3, 0.02, br * 0.008, br * 0.025];
    const pose = [[LL.thigh, 'x'], [LL.shin, 'x'], [RL.thigh, 'x'], [RL.shin, 'x'], [L.up, 'x'], [L.up, 'z'], [L.fore, 'x'], [R.up, 'x'], [R.up, 'z'], [R.fore, 'x'], [chest, 'x']];
    pose.forEach(([o, ax], i) => { const v = i === 8 ? -q[i] : q[i]; lerp(o.rotation, ax, v, a); });
    LL.foot.rotation.x = -(LL.thigh.rotation.x + LL.shin.rotation.x) * 0.45; RL.foot.rotation.x = -(RL.thigh.rotation.x + RL.shin.rotation.x) * 0.45;
    hips.position.y = 0.57 + q[11]; head.rotation.x = q[12] - chest.rotation.x * 0.6;
    lerp(head.rotation, 'y', air || sp > 0.1 || won || dying ? -S.face * 0.3 * (won || dying ? 0 : 1) : Math.sin(t * 0.7) * 0.35 - S.face * 0.3, slow);
    chest.rotation.y = sp > 0.06 && !air ? s * 0.16 : 0;

    // throwing arm
    const y = p.yo, on = !!y;
    if (on) { const k = Math.sin(Math.min(1, y.t / 0.42) * Math.PI); R.up.rotation.set(-1.5 - k * 0.1, 0, -0.05); R.fore.rotation.x = -0.5 * (1 - k); chest.rotation.y = 0.45 * k * 1; }
    yo.visible = string.visible = on;
    if (on) {
      const w = world.yoyoPos(); yo.position.set(w.x, w.y, 0.25); yo.rotation.z -= dt * 34 * y.dir;
      const hx = p.x + y.dir * 0.42, len = Math.max(0.05, Math.abs(w.x - hx));
      string.position.set((w.x + hx) / 2, w.y, 0.25); string.rotation.z = Math.PI / 2; string.scale.set(1, len, 1);
      yoGlow.position.copy(yo.position);
    }
    yoGlow.visible = on;

    S.blink -= dt; if (S.blink < -0.12) S.blink = 1.5 + Math.random() * 3;
    const shut = S.blink < 0 || p.hurtT > 0;
    lids.visible = shut; eyes.visible = !shut;
    wow.visible = dying || p.hurtT > 0 || (air && p.vy < -12); mouth.visible = !wow.visible;
    root.position.set(p.x, p.y, 0);
    root.visible = !(p.inv > 0 && p.hurtT <= 0 && !dying && !won && Math.floor(t * 14) % 2);
    aura.material.opacity = p.comet ? 0.38 + Math.sin(t * 6) * 0.1 : 0;
  }
  yo.visible = string.visible = yoGlow.visible = false;
  return { root, extras: [yo, string, yoGlow], update };
}
