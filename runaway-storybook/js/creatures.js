// The things that climbed out of the storybook. Every model faces +z.
import * as THREE from 'three';
import { sph, dome, box, cap, cone, cyl, tor, mesh, joint, halo, addRim, clay, shiny, glow } from './kit.js';

const PI = Math.PI;
const turnTo = (o, dir, dt, k = 1.1) => { o.rotation.y += (dir * k - o.rotation.y) * (1 - Math.exp(-dt * 10)); };

function eyes(x, y, z, r, iris, white = 0xffffff) {
  return [-1, 1].flatMap((s) => [
    [sph(r, 14, 10), white, [s * x, y, z], [0, 0, 0], [0.95, 1.1, 0.5]],
    [sph(r * 0.55, 10, 8), iris, [s * x * 0.94, y - r * 0.05, z + r * 0.38], [0, 0, 0], [0.8, 1.15, 0.4]],
  ]);
}

function slime() {
  const jelly = addRim(new THREE.MeshPhysicalMaterial({ color: 0x35b8ff, roughness: 0.12, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x0a5fa8, emissiveIntensity: 0.4 }), 1.4, 0xd8f6ff);
  const pts = []; for (let i = 0; i <= 18; i++) { const k = i / 18, a = k * PI * 0.5; pts.push(new THREE.Vector2(i === 18 ? 0 : 0.56 * Math.cos(a) ** 0.62, 0.02 + 0.78 * Math.sin(a) ** 1.05)); }
  pts.unshift(new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0)); pts.splice(0, 2, new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0));
  const skin = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), jelly); skin.castShadow = true;
  const inside = mesh([[sph(0.2), 0x1273c4, [0, 0.27, -0.05]], [sph(0.05, 8, 6), 0xe6fbff, [0.24, 0.42, 0.05]], [sph(0.035, 8, 6), 0xe6fbff, [-0.27, 0.3, 0.02]], [sph(0.025, 8, 6), 0xe6fbff, [-0.12, 0.6, 0.0]]], clay, false);
  const face = joint([0, 0, 0], mesh([...eyes(0.17, 0.42, 0.42, 0.105, 0x10243f), [tor(0.09, 0.02, PI, 14), 0x10243f, [0, 0.27, 0.5], [0, 0, PI]],
    [cone(0.028, 0.06, 6), 0xffffff, [0.045, 0.235, 0.52], [PI, 0, 0]]], shiny, false));
  const body = joint([0, 0, 0], skin, inside, face), root = joint([0, 0, 0], body);
  let sq = 0, was = true;
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt, 0.8);
    if (e.ground && !was) sq = 0.35; was = e.ground; sq *= Math.exp(-dt * 7);
    const wind = e.ground && e.t > 0.85 ? (e.t - 0.85) * 0.9 : 0, air = e.ground ? 0 : 0.18, w = Math.sin(t * 5 + e.id) * 0.03;
    const y = 1 - sq * Math.cos(t * 26) * 0.6 - sq * 0.4 - wind + air + w; body.scale.set(2 - y > 1.5 ? 1.5 : 1 + (1 - y) * 0.7, y, 1 + (1 - y) * 0.7);
  } };
}

function goblin() {
  const G = 0x77b83c, GD = 0x5a9430, L = 0x7a4526;
  const head = joint([0, 0.66, 0.02], mesh([
    [sph(0.31, 24, 18), G, [0, 0.12, 0], [0, 0, 0], [1.08, 0.92, 0.95]], [sph(0.2), G, [0, -0.02, 0.09], [0, 0, 0], [1.2, 0.75, 1]],
    ...[-1, 1].flatMap((s) => [[cone(0.11, 0.52, 12), G, [s * 0.5, 0.2, -0.04], [0, 0, -s * 1.25], [1, 1, 0.45]], [cone(0.06, 0.36, 10), 0xd98a7a, [s * 0.46, 0.19, 0.0], [0, 0, -s * 1.25], [1, 1, 0.4]],
      [cap(0.03, 0.12, 8), 0x3c5c1c, [s * 0.13, 0.27, 0.27], [0, 0, PI / 2 + s * 0.45]]]),
    [cone(0.075, 0.27, 12), GD, [0, 0.08, 0.38], [PI / 2 + 0.3, 0, 0]], [sph(0.066, 10, 8), GD, [0, 0.04, 0.47]],
    [box(0.24, 0.045, 0.05, 0.02), 0x3a1512, [0, -0.06, 0.27]], ...[-0.08, -0.02, 0.07].map((x, i) => [cone(0.022, 0.07, 6), 0xfff6d8, [x, i === 1 ? -0.035 : -0.07, 0.3], [i === 1 ? PI : 0, 0, 0]]),
    // patched hood
    [dome(0.345, PI * 0.5), 0xb5412d, [0, 0.14, -0.05], [-0.45, 0, 0]], [cone(0.2, 0.42, 14), 0xb5412d, [0, 0.45, -0.27], [-1.0, 0, 0]], [sph(0.055, 8, 6), 0xf2c14e, [0, 0.57, -0.46]], [box(0.12, 0.1, 0.02, 0.01), 0xe08a4a, [0.17, 0.4, 0.05], [-0.9, 0.3, 0.2]],
  ]), mesh(eyes(0.125, 0.16, 0.265, 0.075, 0x1c1206, 0xffe14a), shiny, false));
  const arm = (s, held) => joint([s * 0.24, 0.42, 0], mesh([[cap(0.06, 0.2), G, [0, -0.12, 0]], [sph(0.08, 10, 8), GD, [0, -0.28, 0]], ...held]));
  const club = [[cyl(0.1, 0.035, 0.5, 12), 0x8a5a33, [0, -0.28, 0.3], [PI / 2, 0, 0]], [sph(0.105, 12, 8), 0x8a5a33, [0, -0.28, 0.54]], ...[0, 1, 2, 3].map((i) => [cone(0.025, 0.08, 6), 0xcfd3dc, [Math.cos(i * PI / 2) * 0.11, -0.28 + Math.sin(i * PI / 2) * 0.11, 0.46], [0, 0, i * PI / 2 - PI / 2]])];
  const A = arm(1, []), B = arm(-1, club);
  const leg = (s) => joint([s * 0.12, 0.24, 0], mesh([[cap(0.065, 0.09), G, [0, -0.08, 0]], [box(0.15, 0.1, 0.27, 0.045), 0x4c2c18, [0, -0.19, 0.05]]]));
  const P = leg(1), Q = leg(-1);
  const body = joint([0, 0, 0], mesh([[cap(0.2, 0.14), L, [0, 0.4, 0], [0, 0, 0], [1.1, 1, 0.9]], [cone(0.29, 0.2, 14), L, [0, 0.27, 0]], [tor(0.215, 0.032), 0x3d2212, [0, 0.33, 0], [PI / 2, 0, 0]], [box(0.09, 0.08, 0.04, 0.015), 0xf2c14e, [0, 0.33, 0.225]], [sph(0.07, 10, 8), 0xe08a4a, [0.17, 0.3, 0.12]]]), head, A, B);
  const root = joint([0, 0, 0], body, P, Q);
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt);
    const s = Math.sin(t * Math.abs(e.vx) * 4.2 + e.id), mad = Math.abs(e.vx) > 3;
    P.rotation.x = s * 0.8; Q.rotation.x = -s * 0.8; A.rotation.x = -s * 0.7; B.rotation.x = mad ? -2.1 + Math.sin(t * 14) * 0.45 : -0.35 + s * 0.4;
    body.position.y = Math.abs(s) * 0.05; body.rotation.z = s * 0.07; body.rotation.x = mad ? 0.18 : 0.03; head.rotation.z = -s * 0.1;
  } };
}

function wingShape(sc) {
  const s = new THREE.Shape(); s.moveTo(0, 0.12); s.quadraticCurveTo(0.35, 0.62, 0.85, 0.5); s.quadraticCurveTo(1.05, 0.2, 1.1, -0.12);
  s.quadraticCurveTo(0.92, 0.02, 0.76, -0.24); s.quadraticCurveTo(0.6, -0.04, 0.42, -0.3); s.quadraticCurveTo(0.26, -0.1, 0, -0.18);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 8 }); g.scale(sc, sc, sc); return g;
}

function bat() {
  const F = 0x7b3fa8, D = 0x4e2277;
  const wing = (s) => joint([s * 0.2, 0.32, 0], mesh([[wingShape(0.8), 0xc05ad0, [0, 0, 0], [0, s < 0 ? PI : 0, 0]], [cap(0.028, 0.62, 8), D, [s * 0.32, 0.25, 0.015], [0, 0, -s * 1.0]], [cap(0.016, 0.44, 6), D, [s * 0.5, 0.08, 0.02], [0, 0, s * 0.42]], [cap(0.016, 0.44, 6), D, [s * 0.75, 0.13, 0.02], [0, 0, s * 0.2]]]));
  const A = wing(1), B = wing(-1);
  const body = joint([0, 0, 0], mesh([
    [sph(0.29, 22, 16), F, [0, 0.3, 0]], [sph(0.2), 0xb58ad6, [0, 0.22, 0.13], [0, 0, 0], [1, 1, 0.8]],
    ...[-1, 1].flatMap((s) => [[cone(0.12, 0.32, 12), F, [s * 0.17, 0.62, 0], [0, 0, -s * 0.25], [1, 1, 0.5]], [cone(0.07, 0.22, 10), 0xf0a0c0, [s * 0.17, 0.6, 0.04], [0, 0, -s * 0.25], [1, 1, 0.4]],
      [cone(0.026, 0.09, 6), 0xffffff, [s * 0.06, 0.17, 0.285], [PI, 0, 0]], [cap(0.03, 0.05, 6), D, [s * 0.09, 0.0, 0.03]]]),
    [sph(0.035, 8, 6), 0x2a1040, [0, 0.3, 0.29]], [tor(0.07, 0.015, PI, 12), 0x2a1040, [0, 0.23, 0.28], [0, 0, PI]],
  ]), mesh(eyes(0.11, 0.38, 0.235, 0.08, 0xd01830, 0xfff3a8), shiny, false), A, B), root = joint([0, 0, 0], body);
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt, 0.75); const sw = e.mode === 'swoop', f = sw && e.modeT > 0.2 && e.modeT < 0.8 ? 0.5 : Math.sin(t * 17 + e.id) * 0.85;
    A.rotation.z = f; B.rotation.z = -f; A.rotation.y = 0.2; B.rotation.y = -0.2;
    body.position.y = -Math.sin(t * 17 + e.id) * 0.05; body.rotation.x = sw ? 0.5 : 0;
  } };
}

function skeleton() {
  const B = 0xf4ead0, D = 0xcdbf9c, bone = (l, r = 0.035) => [[cap(r, l, 8), B, [0, -l / 2, 0]], [sph(r * 1.6, 10, 8), D, [0, 0, 0]], [sph(r * 1.6, 10, 8), D, [0, -l, 0]]];
  const jaw = joint([0, -0.09, 0.05], mesh([[box(0.25, 0.09, 0.2, 0.04), B, [0, -0.04, 0.05]], ...[-0.08, -0.03, 0.03, 0.08].map((x) => [box(0.035, 0.05, 0.03, 0.008), 0xffffff, [x, 0.02, 0.14]])]));
  const fire = mesh([-1, 1].map((s) => [sph(0.042, 10, 8), 0x63f3ff, [s * 0.11, 0.05, 0.235]]), glow, false);
  const head = joint([0, 0.56, 0], mesh([[sph(0.27, 24, 18), B, [0, 0.1, -0.01], [0, 0, 0], [1, 0.98, 1]], [box(0.29, 0.14, 0.22, 0.05), B, [0, -0.05, 0.08]],
    ...[-1, 1].map((s) => [sph(0.085, 14, 10), 0x201430, [s * 0.11, 0.05, 0.205], [0, 0, 0], [1, 1.15, 0.45]]), [cone(0.035, 0.07, 4), 0x201430, [0, -0.03, 0.225], [0.2, 0, 0], [1, 1, 0.5]], ...[-0.09, -0.03, 0.03, 0.09].map((x) => [box(0.04, 0.05, 0.03, 0.008), 0xffffff, [x, -0.115, 0.18]]),
    [tor(0.25, 0.035), 0x8a6a3a, [0, 0.2, -0.01], [PI / 2 - 0.12, 0, 0]], ...[0, 1, 2, 3, 4].map((i) => [cone(0.045, 0.12, 5), 0xc79a4a, [Math.sin(i * 1.257) * 0.25, 0.3, Math.cos(i * 1.257) * 0.25 - 0.01]])]), jaw, fire);
  const limb = (x, y, a, b, end = []) => { const lo = joint([0, -a, 0], mesh([...bone(b), ...end])), up = joint([x, y, 0], mesh(bone(a)), lo); return { up, lo }; };
  const sword = [[box(0.05, 0.62, 0.11, 0.015), 0xb7c3cf, [0, -0.26, 0.42], [PI / 2, 0, 0]], [box(0.09, 0.06, 0.26, 0.02), 0x9a7432, [0, -0.26, 0.11], [PI / 2, 0, 0]], [cap(0.03, 0.12, 8), 0x5a3a1c, [0, -0.26, 0.02], [PI / 2, 0, 0]]];
  const A = limb(0.24, 0.4, 0.22, 0.22), S = limb(-0.24, 0.4, 0.22, 0.22, sword), foot = [[box(0.1, 0.05, 0.2, 0.02), B, [0, -0.25, 0.05]]];
  const P = limb(0.1, 0, 0.25, 0.24, foot), Q = limb(-0.1, 0, 0.25, 0.24, foot);
  const chest = joint([0, 0, 0], mesh([[cap(0.035, 0.36, 8), D, [0, 0.22, -0.03]], ...[0, 1, 2, 3].map((i) => [tor(0.175 - i * 0.014, 0.026, PI * 2, 18), B, [0, 0.4 - i * 0.083, 0.02], [PI / 2 + 0.12, 0, 0], [1, 0.72, 1]]), [cap(0.03, 0.4, 8), B, [0, 0.43, 0], [0, 0, PI / 2]], [box(0.26, 0.1, 0.14, 0.04), D, [0, 0, 0]],
    [box(0.44, 0.62, 0.03, 0.012), 0x5b2a86, [0, 0.12, -0.17], [0.14, 0, 0]], [tor(0.17, 0.05), 0x5b2a86, [0, 0.46, -0.02], [PI / 2, 0, 0]]]), head, A.up, S.up);
  const hips = joint([0, 0.53, 0], chest, P.up, Q.up), root = joint([0, 0, 0], hips); let c = 0;
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt); const b = e.mode === 'bones', rise = b && e.modeT > 3.2;
    c += ((b ? 1 : 0) - c) * (1 - Math.exp(-dt * 16)); const s = Math.sin(t * 5 + e.id), k = 1 - c, shake = rise ? Math.sin(t * 60) * 0.04 : 0;
    hips.position.y = 0.53 * k + 0.1; hips.position.y -= 0.08 * k; hips.position.x = shake;
    P.up.rotation.set(-s * 0.55 * k + 1.5 * c, 0, 0.7 * c); Q.up.rotation.set(s * 0.55 * k - 1.5 * c, 0, -0.9 * c); P.lo.rotation.x = Math.max(0, s) * 0.7 * k; Q.lo.rotation.x = Math.max(0, -s) * 0.7 * k;
    A.up.rotation.set(s * 0.5 * k, 0, 0.12 + 1.35 * c); S.up.rotation.set(-0.5 * k, 0, -0.12 - 1.35 * c); S.lo.rotation.x = (-0.5 + s * 0.15) * k;
    chest.rotation.x = 0.06 * k + 1.35 * c; chest.rotation.z = s * 0.05 * k; head.position.set(0.22 * c, 0.56 - 0.2 * c, -0.2 * c); head.rotation.set(-1.2 * c, 0.4 * c, s * 0.08 * k + 0.5 * c);
    jaw.rotation.x = (0.12 + Math.abs(Math.sin(t * 9)) * 0.14) * k; fire.visible = !b || rise;
  } };
}

function dizzy() {
  const g = joint([0, 0, 0]); for (let i = 0; i < 4; i++) { const m = mesh([[sph(0.08, 8, 6), 0xffe14a]], glow, false); m.position.set(Math.cos(i * PI / 2) * 0.5, 0, Math.sin(i * PI / 2) * 0.5); g.add(m); } g.visible = false; return g;
}

function orc() {
  const K = 0x6f8f5e, KD = 0x587548, IR = 0x7d8699, IRD = 0x5a6275;
  const fires = mesh(eyes(0.13, 0.08, 0.265, 0.06, 0x8a0f0f, 0xffb03a), shiny, false);
  const head = joint([0, 1.36, 0.1], mesh([[sph(0.3, 24, 18), K, [0, 0.02, 0], [0, 0, 0], [1.05, 0.95, 0.95]], [sph(0.23), K, [0, -0.13, 0.09], [0, 0, 0], [1.25, 0.75, 1]], [sph(0.07, 12, 8), KD, [0, 0.0, 0.31], [0, 0, 0], [1.4, 0.8, 0.8]],
    ...[-1, 1].flatMap((s) => [[cone(0.045, 0.2, 10), 0xfff4d6, [s * 0.14, -0.08, 0.3], [0.1, 0, -s * 0.18]], [cap(0.035, 0.14, 8), 0x33442a, [s * 0.13, 0.155, 0.265], [0, 0, PI / 2 + s * 0.35]], [cone(0.08, 0.22, 10), K, [s * 0.36, 0.02, 0], [0, 0, -s * 1.4], [1, 1, 0.5]],
      [cone(0.09, 0.3, 12), 0xf0e2bd, [s * 0.35, 0.33, -0.03], [0, 0, -s * 0.75]], [cone(0.055, 0.2, 10), 0xf0e2bd, [s * 0.47, 0.49, -0.03], [0, 0, -s * 0.15]]]),
    [box(0.3, 0.035, 0.05, 0.015), 0x2d1712, [0, -0.17, 0.29]]]), mesh([[dome(0.335, PI * 0.45), IR, [0, 0.07, -0.02], [-0.12, 0, 0]], [tor(0.325, 0.035), IRD, [0, 0.13, -0.02], [PI / 2 - 0.12, 0, 0]], [box(0.07, 0.28, 0.06, 0.02), IRD, [0, 0.16, 0.31], [-0.25, 0, 0]]], shiny), fires);
  const shield = joint([0.1, -0.4, 0.28], mesh([[cyl(0.56, 0.56, 0.09, 30), 0x8c4a28, [0, 0, 0], [PI / 2, 0, 0]], ...[-0.3, -0.1, 0.1, 0.3].map((x) => [box(0.015, 0.95, 0.1, 0.004), 0x5c2c16, [x, 0, 0.002], [0, 0, 0], [1, Math.sqrt(1 - (x / 0.56) ** 2), 1]])]),
    mesh([[tor(0.55, 0.05, PI * 2, 32), IR, [0, 0, 0.02]], [sph(0.17, 18, 12), IR, [0, 0, 0.06], [0, 0, 0], [1, 1, 0.7]], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [sph(0.035, 8, 6), 0xf2c14e, [Math.cos(i * PI / 4) * 0.42, Math.sin(i * PI / 4) * 0.42, 0.06]])], shiny));
  const arm = (s) => joint([s * 0.5, 1.12, 0.02], mesh([[cap(0.14, 0.28), K, [0, -0.2, 0.02]], [sph(0.16, 14, 10), KD, [0, -0.46, 0.06]], [cyl(0.155, 0.145, 0.16), 0x4a2c1a, [0, -0.33, 0.03]]]), mesh([[dome(0.23, PI * 0.5), IR, [s * 0.04, 0.03, 0], [0, 0, -s * 0.4]], [cone(0.05, 0.17, 8), 0xf0e2bd, [s * 0.1, 0.28, 0], [0, 0, -s * 0.4]]], shiny));
  const A = arm(1), B = arm(-1); A.add(shield);
  const leg = (s) => joint([s * 0.24, 0.46, 0], mesh([[cap(0.15, 0.12), 0x4a3a5a, [0, -0.12, 0]], [box(0.3, 0.2, 0.42, 0.08), 0x3b2417, [0, -0.35, 0.06]]]), mesh([[box(0.31, 0.09, 0.16, 0.04), IR, [0, -0.38, 0.22]]], shiny)), P = leg(1), Q = leg(-1);
  const body = joint([0, 0, 0], mesh([[sph(0.52, 24, 18), K, [0, 0.86, 0], [0, 0, 0], [1.02, 0.95, 0.82]], [sph(0.42), 0x8fae78, [0, 0.78, 0.15], [0, 0, 0], [0.9, 0.85, 0.75]], [tor(0.44, 0.075, PI * 2, 28), 0x4a2c1a, [0, 0.56, 0], [PI / 2, 0, 0], [1, 0.84, 1]], [box(0.34, 0.34, 0.05, 0.03), 0x9c2f35, [0, 0.4, 0.37], [-0.15, 0, 0]], [cap(0.05, 0.85, 8), 0x4a2c1a, [0, 0.95, 0.37], [-0.25, 0, 0.8]], [box(0.18, 0.15, 0.07, 0.03), 0xf2c14e, [0, 0.56, 0.4]]]), head, A, B);
  const st = dizzy(); st.position.y = 2.05; const root = joint([0, 0, 0], body, P, Q, st);
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt, 1.0); const ch = e.mode === 'charge', wu = e.mode === 'windup', sn = e.mode === 'stun', s = Math.sin(t * (ch ? 20 : 6) + e.id) * (wu || sn ? 0 : 1);
    P.rotation.x = s * 0.6; Q.rotation.x = -s * 0.6; body.position.y = Math.abs(s) * 0.06; body.rotation.z = s * 0.05;
    const l = (o, k, v) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * 12)); };
    l(body.rotation, 'x', ch ? 0.32 : wu ? -0.2 : sn ? 0.12 : 0.04); l(A.rotation, 'x', sn ? 0.3 : -0.75); l(A.rotation, 'y', sn ? 0.8 : -0.45); l(B.rotation, 'x', ch ? 0.9 : s * 0.4); head.rotation.z = sn ? Math.sin(t * 6) * 0.25 : 0; body.position.x = wu ? Math.sin(t * 50) * 0.03 : 0;
    st.visible = sn; st.rotation.y = t * 5;
  } };
}

export function dragon() {
  const S = 0x159a8c, SD = 0x0d6f6c, BL = 0xf4c95d, HN = 0xfbeccb;
  const jaw = joint([0, -0.1, 0.12], mesh([[box(0.44, 0.13, 0.78, 0.06), SD, [0, -0.07, 0.36]], [box(0.3, 0.05, 0.6, 0.02), 0xd9455f, [0, 0.0, 0.34]], ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => [cone(0.035, 0.12, 6), 0xffffff, [s * 0.18, 0.04, 0.3 + i * 0.17]]))]));
  const maw = halo(0xff7a20, 1.8, 0); maw.position.set(0, 0, 0.75);
  const head = joint([0, 0, 0], mesh([[sph(0.42, 24, 18), S, [0, 0.12, 0], [0, 0, 0], [1, 0.9, 1.1]], [box(0.52, 0.32, 0.85, 0.14), S, [0, 0.06, 0.48]], [sph(0.24), S, [0, 0.13, 0.86], [0, 0, 0], [1.1, 0.7, 0.7]],
    ...[-1, 1].flatMap((s) => [[sph(0.06, 10, 8), 0x0a3b3c, [s * 0.12, 0.23, 1.0]], [cone(0.12, 0.62, 12), HN, [s * 0.25, 0.52, -0.33], [-0.95, 0, -s * 0.2]], [cone(0.07, 0.34, 10), HN, [s * 0.4, 0.2, -0.3], [-1.3, 0, -s * 0.5]], [box(0.13, 0.08, 0.36, 0.035), SD, [s * 0.25, 0.4, 0.2], [0.25, 0, s * 0.45]], [cone(0.18, 0.4, 5), BL, [s * 0.47, 0.03, -0.12], [-0.7, 0, -s * 1.3], [1, 1, 0.3]],
      ...[0, 1, 2].map((i) => [cone(0.04, 0.14, 6), 0xffffff, [s * 0.21, -0.12, 0.42 + i * 0.18], [PI, 0, 0]])]), ...[0, 1, 2].map((i) => [cone(0.08, 0.24, 8), BL, [0, 0.5 - i * 0.02, 0.05 - i * 0.18], [-0.5, 0, 0]])]),
    mesh([-1, 1].flatMap((s) => [[sph(0.11, 14, 10), 0xffe14a, [s * 0.3, 0.25, 0.24], [0, s * 0.9, 0], [1, 1, 0.55]], [sph(0.055, 8, 6), 0x1a0505, [s * 0.35, 0.25, 0.28], [0, s * 0.9, 0], [0.45, 1.5, 0.4]]]), glow, false), jaw, maw);
  const necks = [0, 1, 2, 3, 4, 5].map((i) => { const r = 0.42 - i * 0.035; return joint([0, 0, 0], mesh([[sph(r, 18, 14), S, [0, 0, 0]], [sph(r * 0.86, 14, 10), BL, [0, -r * 0.12, r * 0.3]], [cone(0.11, 0.32, 8), BL, [0, r * 0.7, -r * 0.75], [-0.9, 0, 0]]])); });
  const tails = [...Array(9)].map((_, i) => { const r = 0.52 - i * 0.05; return joint([0, 0, 0], mesh([[sph(r, 16, 12), S], [cone(0.1, 0.28, 8), BL, [0, r * 0.95, 0], [-0.4, 0, 0]], ...(i === 8 ? [[cone(0.34, 0.6, 4), BL, [0, 0, -0.35], [-PI / 2, 0, 0], [1, 1, 0.3]]] : [])])); });
  const mem = new THREE.Shape(); mem.moveTo(0, 0); mem.quadraticCurveTo(0.8, 1.7, 2.5, 1.9); mem.quadraticCurveTo(3.4, 1.0, 3.5, -0.5); mem.quadraticCurveTo(2.9, 0.1, 2.5, -0.95); mem.quadraticCurveTo(2.0, -0.15, 1.45, -1.05); mem.quadraticCurveTo(0.9, -0.3, 0, -0.8);
  const mg = new THREE.ExtrudeGeometry(mem, { depth: 0.04, bevelEnabled: false, curveSegments: 10 });
  const stick = (x0, y0, x1, y1, r) => { const l = Math.hypot(x1 - x0, y1 - y0); return [cap(r, l, 8), SD, [(x0 + x1) / 2, (y0 + y1) / 2, 0.03], [0, 0, Math.atan2(y1 - y0, x1 - x0) - PI / 2]]; };
  const wing = (s) => { const g = joint([s * 0.55, 1.95, -0.25], mesh([[mg, 0xff8a3c], stick(0, 0, 1.0, 1.25, 0.11), stick(1.0, 1.25, 2.5, 1.9, 0.09), stick(2.5, 1.9, 3.5, -0.5, 0.05), stick(1.2, 1.3, 2.5, -0.95, 0.05), stick(1.0, 1.2, 1.45, -1.05, 0.045), [cone(0.09, 0.35, 8), HN, [2.55, 2.08, 0.03], [0, 0, -0.4]]])); g.scale.x = s; return g; };
  // mirrored wing needs both faces
  const A = wing(1), B = wing(-1);
  B.children[0].material = clay.clone(); addRim(B.children[0].material, 0.75); B.children[0].material.side = THREE.DoubleSide;
  const leg = (s) => joint([s * 0.55, 0.85, -0.25], mesh([[sph(0.42, 16, 12), S, [0, -0.1, 0], [0, 0, 0], [0.75, 1.15, 1.05]], [cap(0.19, 0.2), SD, [0, -0.5, 0.12]], [box(0.46, 0.22, 0.65, 0.1), S, [0, -0.74, 0.2]], ...[-1, 0, 1].map((k) => [cone(0.07, 0.24, 8), HN, [k * 0.15, -0.76, 0.6], [PI / 2, 0, 0]])])), P = leg(1), Q = leg(-1);
  const arm = (s) => joint([s * 0.55, 1.55, 0.5], mesh([[cap(0.13, 0.28), S, [0, -0.15, 0.08], [-0.6, 0, 0]], [sph(0.15, 12, 8), SD, [0, -0.32, 0.25]], ...[-1, 0, 1].map((k) => [cone(0.045, 0.16, 6), HN, [k * 0.08, -0.36, 0.4], [PI / 2 + 0.4, 0, 0]])])), F = arm(1), H = arm(-1);
  const body = joint([0, 0, 0], mesh([[sph(0.95, 28, 20), S, [0, 1.35, 0], [0.45, 0, 0], [0.88, 1.12, 0.95]], ...[0, 1, 2, 3, 4].map((i) => [sph(0.6, 18, 12), i % 2 ? 0xe5b548 : BL, [0, 1.95 - i * 0.27, 0.42 + Math.sin(i * 0.75) * 0.17], [0, 0, 0], [0.95 - Math.abs(i - 2) * 0.06, 0.34, 0.75]]), ...[0, 1, 2].map((i) => [cone(0.15, 0.42, 8), BL, [0, 2.2 - i * 0.42, -0.55 - i * 0.24], [-0.8 - i * 0.2, 0, 0]])]), A, B, F, H, P, Q, head, ...necks, ...tails);
  const root = joint([0, 0, 0], body); let open = 0;
  return { root, update(e, t, dt) {
    turnTo(root, e.dir, dt, 1.18); const fly = e.mode === 'fly' || e.mode === 'enter', dead = e.dead, hurt = e.inv > 0.5;
    const flap = fly ? Math.sin(t * 9) * 0.75 : e.mode === 'crouch' ? -0.6 : 0.45 + Math.sin(t * 2) * 0.1;
    for (const [w, s] of [[A, 1], [B, -1]]) { w.rotation.z += (s * (flap * (dead ? 0 : 1) - (dead ? 0.8 : 0)) - w.rotation.z) * (1 - Math.exp(-dt * 14)); w.rotation.y = s * (fly ? 0.25 : 0.85); }
    const want = e.mode === 'perch' && (e.modeT > 0.6) ? 0.25 + 0.4 * Math.max(0, Math.sin(e.modeT * 6)) : fly ? 0.4 : 0.05;
    open += ((hurt || dead ? 0.7 : want) - open) * (1 - Math.exp(-dt * 12)); jaw.rotation.x = open; maw.material.opacity = dead ? 0 : open * 1.1;
    const dip = e.mode === 'perch' ? 0.35 : e.mode === 'crouch' ? 0.8 : 0.1, base = new THREE.Vector3(0, 2.0, 0.45), tip = new THREE.Vector3(Math.sin(t * 1.4) * 0.15, 2.95 - dip * 0.9 + Math.sin(t * 2.2) * 0.1 - (dead ? 1.9 : 0), 1.55 + dip * 0.35 - (hurt ? 0.6 : 0)), mid = new THREE.Vector3(0, 2.95 - dip * 0.4 - (dead ? 1 : 0), 0.65);
    const at = (k, o) => o.set(0, 0, 0).addScaledVector(base, (1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(tip, k * k);
    necks.forEach((n, i) => { at(i / 6, n.position); n.rotation.x = 0.2 + i * 0.05; }); head.position.copy(tip); head.rotation.x = dead ? 0.4 : 0.1 + dip * 0.15 - open * 0.25;
    tails.forEach((n, i) => n.position.set(Math.sin(t * 2.2 - i * 0.45) * i * 0.09, Math.max(0.28 - i * 0.015, 0.95 - i * 0.2) + (fly ? 0.3 - i * 0.02 + Math.sin(t * 4 - i * 0.5) * 0.15 : 0) + (i > 5 && !fly ? (i - 5) * 0.12 : 0), -0.75 - i * 0.4));
    P.rotation.x = Q.rotation.x = fly ? 0.7 : 0; F.rotation.x = Math.sin(t * 2) * 0.12; H.rotation.x = -F.rotation.x;
    body.position.y = e.mode === 'crouch' ? -0.2 : Math.sin(t * 2.2) * 0.03; body.rotation.x = fly ? 0.12 : 0; body.position.x = hurt ? Math.sin(t * 70) * 0.09 : 0; body.rotation.z = dead ? Math.min(1.1, e.deadT * 1.2) : 0;
  } };
}

export const makeCreature = (type) => ({ slime, goblin, bat, skeleton, orc, dragon })[type]();
