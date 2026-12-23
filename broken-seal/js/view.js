// Draws the world the rules describe. Reads the simulation, never changes it.
import * as THREE from 'three';
import { T, ENEMY } from './sim.js';
import { joint } from './kit.js';
import { makeHero } from './hero.js';
import { makeCreature } from './creatures.js';
import * as P from './props.js';
import { buildScenery, THEMES } from './scenery.js';
import { clay } from './kit.js';
import { light, setMood } from './toon.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOV = 34;

export class View {
  constructor(canvas) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.06;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 260);
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight();
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; s.shadow.radius = 5;
    Object.assign(s.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 60 });
    this.scene.add(this.hemi, s, s.target);
    this.hero = makeHero(); this.scene.add(this.hero.root, ...this.hero.extras);
    this.shake = 0; this.zoom = 0; this.look = new THREE.Vector3(5, 6, 0); this.lead = 0; this.quality = 2; this.slow = 0;
    this.makeParticles(); this.resize(); addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.4, 2][this.quality])); this.r.setSize(w, h, false);
    light.px.value = 2 / h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    // keep a playable width in view on tall phones
    const half = Math.tan(FOV * Math.PI / 360); this.dist = Math.min(27, Math.max(15.2, 6.0 / (half * this.cam.aspect)));
  }

  // Steps resolution down if a device can't keep up.
  watch(ms) { this.slow = this.slow * 0.97 + (ms > 24 ? 1 : 0) * 0.03; if (this.slow > 0.6 && this.quality > 0) { this.quality--; this.slow = 0; if (!this.quality) this.sun.shadow.mapSize.set(1024, 1024), this.sun.shadow.map?.dispose(), (this.sun.shadow.map = null); this.resize(); } }

  makeParticles() {
    this.N = 320; this.pi = 0; this.parts = [...Array(this.N)].map(() => ({ life: 0 }));
    this.pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), this.N); this.pm.frustumCulled = false; this.pm.setColorAt(0, new THREE.Color(1, 1, 1)); this.scene.add(this.pm);
    this.sm = new THREE.InstancedMesh(P.starGeo(1, 0.5, 0.3), new THREE.MeshBasicMaterial({ toneMapped: false }), this.N); this.sm.frustumCulled = false; this.sm.setColorAt(0, new THREE.Color(1, 1, 1)); this.scene.add(this.sm);
    this.cm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 1.1, 1.2), clay.clone(), this.N); this.cm.material.vertexColors = false; this.cm.frustumCulled = false; this.cm.setColorAt(0, new THREE.Color(1, 1, 1)); this.scene.add(this.cm);
    this.rings = [...Array(8)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.life = 0; this.scene.add(m); return m; });
    // drifting pages, motes or embers
    const n = 90; this.dust = [...Array(n)].map((_, i) => ({ x: Math.random() * 40, y: Math.random() * 16, z: -7 + Math.random() * 9, s: 0.5 + Math.random(), p: i }));
    this.dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.85, fog: false }), n); this.dm.frustumCulled = false; this.scene.add(this.dm);
  }
  burst(x, y, n, { color = [0xffffff], speed = 5, size = 0.16, life = 0.6, grav = 14, up = 2, star = false, chunk = false, z = 0.4 } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.4 + Math.random() * 0.6), q = this.parts[this.pi++ % this.N];
      Object.assign(q, { x, y, z: z + (Math.random() - 0.5) * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v + up, vz: (Math.random() - 0.3) * v * 0.5, life, max: life, size: size * (0.6 + Math.random() * 0.8), grav, kind: chunk ? 2 : star ? 1 : 0, spin: Math.random() * 8 - 4, c: new THREE.Color(color[(Math.random() * color.length) | 0]) }); }
  }
  ring(x, y, color, size = 2, flat = false) { const m = this.rings.find((q) => q.life <= 0) || this.rings[0]; m.life = 1; m.size = size; m.material.color.set(color); m.position.set(x, y, flat ? 0 : 0.6); m.rotation.x = flat ? -Math.PI / 2 : 0; m.visible = true; }

  load(world, theme) {
    if (this.level) { this.scene.remove(this.level); const keep = new Set(); this.scene.traverse((o) => { if (o.geometry) keep.add(o.geometry); }); this.level.traverse((o) => { if (o.geometry && !keep.has(o.geometry) && !o.geometry.userData.shared && !o.isSkinnedMesh) o.geometry.dispose(); }); }
    this.world = world; this.theme = theme; const TH = THEMES[theme], L = this.level = new THREE.Group(); this.scene.add(L);
    this.scenery = buildScenery(world, theme); L.add(this.scenery.group, this.scenery.sky);
    setMood(TH.mood); this.scene.fog = new THREE.Fog(TH.fog, TH.near + 6, TH.far); this.scene.background = new THREE.Color(TH.sky[2]);
    this.sun.color.set(TH.sun); this.sun.intensity = TH.sunI; this.hemi.color.set(TH.hemi[0]); this.hemi.groundColor.set(TH.hemi[1]); this.hemi.intensity = TH.hemi[2];
    this.TH = TH; this.dm.material.color.set(TH.dust[0]); this.dm.material.blending = TH.dust[2] ? THREE.AdditiveBlending : THREE.NormalBlending;
    const D = this.dyn = new THREE.Group(); L.add(D);
    const put = (m, x, y, z = 0) => { m.position.set(x, y, z); D.add(m); return m; };
    this.blocks = new Map(); this.crumbs = new Map(); const brick = P.makeBrick(TH.brick), crumb = P.makeCrumb(TH.brick), myst = P.makeMystery();
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) { const t = world.tile(x, y); if (t === T.BRICK) this.blocks.set(x + ',' + y, { m: put(brick.clone(), x + 0.5, y + 0.5), t: 9, y: y + 0.5 }); if (t === T.MYSTERY) this.blocks.set(x + ',' + y, { m: put(myst.clone(), x + 0.5, y + 0.5), t: 9, y: y + 0.5, q: true }); if (t === T.CRUMBLE) this.crumbs.set(x + ',' + y, { m: put(crumb.clone(), x + 0.5, y + 1), y: y + 1, s: 1 }); }
    this.jets = world.jets.map((c) => { const j = P.makeJet(c.h); put(j.root, c.x, c.y); return j; }); this.winds = world.winds.map((c) => { const j = P.makeWind(c.x1 - c.x0, c.y1 - c.y0 + 1); put(j.root, (c.x0 + c.x1) / 2, c.y0); return j; });
    this.stars = world.coins.map((c) => put(P.makeStar(), c.x, c.y));
    this.pages = world.pages.map((c) => { const p = P.makePage(); put(p.root, c.x, c.y); return p; });
    this.movers = world.platforms.map((m, i) => { const b = P.makeBook(m.w, i + 1, true); put(b.root, m.x, m.y); return b; });
    this.lamps = world.checkpoints.map((c) => { const l = P.makeLantern(); put(l.root, c.x, c.y, -0.9); return l; });
    this.springs = world.springs.map((c) => { const l = P.makeSpring(TH.spring); put(l.root, c.x, c.y); return l; });
    this.portal = world.goal && P.makePortal(); if (this.portal) put(this.portal.root, world.goal.x, world.goal.y, -1.0);
    this.foes = new Map(); this.items = new Map(); this.shots = new Map(); for (const q of this.parts) q.life = 0;
    this.snap();
  }
  snap() { const p = this.world.p; this.look.set(p.x + 2, p.y + 3, 0); this.lead = 2; this.baseY = p.y; }

  // Cast photo for the title screen.
  stage(on) {
    if (this.cast) { this.scene.remove(this.cast.g); this.cast = null; } this.dyn.visible = !on; this.staged = on; if (!on) return;
    const g = new THREE.Group(), list = [], add = (type, x, y, z, dir, s = 1) => { const m = makeCreature(type), h = joint([x, y, z], m.root); if (m.extras) m.root.add(...m.extras); h.scale.setScalar(s); g.add(h); list.push({ m, h, y, e: { id: list.length * 2, dir, t: 0, vx: type === 'goblin' ? 2 : 0, mode: 'walk', modeT: 0, ground: true, inv: 0 } }); };
    const book = P.makePortal(); book.root.position.set(11.4, 3, -2.4); book.root.scale.setScalar(1.25); g.add(book.root);
    add('goblin', 10.0, 3, -0.4, -1, 1.05); add('slime', 8.6, 3, -1.7, -1, 0.9); add('skeleton', 11.6, 3, -0.7, -0.8, 1); add('bat', 9.3, 5.6, -1.4, -1, 1.05); add('wraith', 13.4, 4.9, -1.8, -1, 1.0); add('orc', 13.3, 3, -1.3, -1, 0.95);
    this.cast = { g, list, book }; this.scene.add(g);
  }

  frame(dt, t) {
    const w = this.world, p = w.p; this.scenery.update(t);
    if (this.staged) {
      this.cast.book.update(true, t, dt); for (const c of this.cast.list) { c.e.t += dt; c.m.update(c.e, t, dt); if (c.y > 4) c.h.position.y = c.y + Math.sin(t * 2 + c.e.id) * 0.2; }
      const tp = this.tp ||= { ...p, vx: 0, vy: 0, ground: true, dir: 0.42, yo: null, hurtT: 0, inv: 0, comet: true, pose: 1, z: 1.15, scale: 1.3 }; tp.x = 7.15; tp.y = 3; this.hero.update(tp, t, dt, null);
    } else this.sync(w, t, dt);

    // particles
    const o = this.tmp ||= new THREE.Object3D(); const zero = this.z0 ||= new THREE.Matrix4().makeScale(0, 0, 0);
    const MS = [this.pm, this.sm, this.cm]; this.parts.forEach((q, i) => { if (q.life > 0) { q.life -= dt; q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.kind === 2 ? q.spin * q.life * 2 : 0, 0, q.spin * q.life * 3); o.scale.setScalar(Math.max(0, q.size * Math.min(1, q.life / q.max * 1.6))); o.updateMatrix(); MS.forEach((m, k) => m.setMatrixAt(i, k === q.kind ? o.matrix : zero)); MS[q.kind].setColorAt(i, q.c); } else MS.forEach((m) => m.setMatrixAt(i, zero)); });
    const live = this.parts.some((q) => q.life > 0); for (const m of MS) { m.count = live ? this.N : 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    for (const m of this.rings) if (m.life > 0) { m.life -= dt * 2.6; m.scale.setScalar(m.size * (1 - m.life * m.life * 0.85)); m.material.opacity = Math.max(0, m.life) * 0.8; m.visible = m.life > 0; }
    const [, up, , dz] = this.TH.dust;
    this.dust.forEach((d, i) => { d.y += up * d.s * dt; d.x += Math.sin(t * 0.8 + d.p) * dt * 0.5 - dt * 0.35; const wx = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a)); d.x = wx(d.x, this.look.x - 20, this.look.x + 20); d.y = wx(d.y, this.look.y - 8, this.look.y + 9); o.position.set(d.x, d.y, d.z); o.rotation.set(t * d.s + d.p, t * 0.7 + d.p, d.p); o.scale.setScalar(d.s * dz); o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); }); this.dm.instanceMatrix.needsUpdate = true;
    if (!this.quality) { this.r.shadowMap.autoUpdate = false; this.odd = !this.odd; if (this.odd) this.r.shadowMap.needsUpdate = true; } // slow devices redraw shadows every other frame
    this.camera(w, p, dt, t); this.r.render(this.scene, this.cam);
  }

  camera(w, p, dt, t) {
    const c = this.cam, a = w.arena?.active ? w.arena : null;
    if (this.staged) {
      const wide = c.aspect > 1.05; const d = wide ? 11.2 : Math.min(19, 9.8 / c.aspect); const lx = wide ? 7.55 - (c.aspect - 1.3) * 1.6 : 8.75;
      c.position.set(lx + Math.sin(t * 0.25) * 0.35, 5.0 + (wide ? 0 : 0.6), d); c.lookAt(lx, wide ? 4.75 : 3.7, -0.5); this.look.set(lx, 6, 0);
    } else {
      this.lead += (p.dir * 2.6 + p.vx * 0.12 - this.lead) * (1 - Math.exp(-dt * 2));
      if (p.ground || p.y < this.baseY || p.y > this.baseY + 4) this.baseY += (p.y - this.baseY) * (1 - Math.exp(-dt * (p.y < this.baseY ? 7 : 4)));
      let tx = p.x + this.lead, ty = Math.max(4.9, this.baseY + 2.2), D = this.dist;
      if (a) { const half = Math.tan(FOV * Math.PI / 360) * c.aspect * this.zoom; tx = half * 2 < a.x1 - a.x0 ? Math.max(a.x0 + half - 1, Math.min(a.x1 - half + 1, p.x * 0.6 + a.mid * 0.4)) : a.mid; ty = a.floor + 3.7; if (c.aspect > 1.2) D = Math.max(D, Math.min(23, 11.4 / (Math.tan(FOV * Math.PI / 360) * c.aspect))); }
      if (w.state === 'won') { tx = p.x; ty = p.y + 1.7; D = this.dist * 0.6; }
      if (w.state === 'dying') { tx = this.look.x; ty = this.look.y; }
      this.zoom += (D - this.zoom) * (1 - Math.exp(-dt * 2.5)); if (!this.zoom || this.zoom < 5) this.zoom = D;
      const hx = Math.tan(FOV * Math.PI / 360) * c.aspect * D; tx = Math.max(Math.min(hx - 2, w.w / 2), Math.min(w.w - hx + 2, tx));
      this.look.x += (tx - this.look.x) * (1 - Math.exp(-dt * 7)); this.look.y += (ty - this.look.y) * (1 - Math.exp(-dt * 5));
      this.shake *= Math.exp(-dt * 7); const k = calm ? 0 : this.shake;
      c.position.set(this.look.x + Math.sin(t * 71) * k, this.look.y + 2.3 + Math.cos(t * 83) * k, this.zoom); c.lookAt(this.look.x + Math.sin(t * 71) * k, this.look.y, 0);
    }
    const lx = this.look.x, ly = this.look.y; this.sun.position.set(lx - 9, ly + 17, 15); this.sun.target.position.set(lx, ly - 3, -1); this.scenery.sky.position.set(c.position.x, 2, 0);
  }

  sync(w, t, dt) {
    const p = w.p, near = (x) => Math.abs(x - this.look.x) < 24; this.hero.update(p, t, dt, w);
    if (p.ground && Math.abs(p.vx) > 6 && Math.random() < dt * 16) this.burst(p.x - p.dir * 0.3, p.y + 0.08, 1, { color: [0xfff3d6, 0xe8dcc0], speed: 1.2, size: 0.13, life: 0.4, grav: -1, up: 0.6 });
    if (p.yo && Math.random() < dt * 60) { const q = w.yoyoPos(); this.burst(q.x, q.y, 1, { color: [0xffc040, 0xff7a20], speed: 1, size: 0.12, life: 0.35, grav: 0, up: 0, star: true }); }
    w.coins.forEach((c, i) => { const m = this.stars[i]; m.visible = !c.got && near(c.x); m.rotation.y = t * 3 + c.x * 0.4; m.position.y = c.y + Math.sin(t * 3 + c.x) * 0.05; });
    w.pages.forEach((c, i) => { const m = this.pages[i]; m.root.visible = !c.got && near(c.x); if (m.root.visible) m.update(t); });
    w.platforms.forEach((m, i) => { const b = this.movers[i]; b.root.position.set(m.x, m.y, 0); b.root.rotation.z = Math.sin(t * 2 + i) * 0.015; b.update(t); });
    w.checkpoints.forEach((c, i) => this.lamps[i].update(c, t, dt)); w.springs.forEach((s, i) => this.springs[i].update(s));
    if (this.portal) { this.portal.root.visible = w.goal.open || !w.arena; this.portal.update(w.goal.open, t, dt); if (w.goal.open && near(w.goal.x) && Math.random() < dt * 14) this.burst(w.goal.x + (Math.random() - 0.5) * 2, w.goal.y + 0.4 + Math.random() * 2, 1, { color: [0xffe27a, 0xff9ae0, 0x8fd8ff], speed: 0.6, size: 0.12, life: 1.1, grav: -2, star: true }); }
    for (const b of this.blocks.values()) { b.t += dt; const k = b.t < 0.3 ? Math.sin(b.t / 0.3 * Math.PI) * 0.35 : b.q ? Math.sin(t * 3 + b.m.position.x) * 0.02 : 0; b.m.position.y = b.y + k; }
    for (const [k, b] of this.crumbs) { const c = w.crumbs[k], m = b.m; if (c?.gone) { b.s = 0; m.position.y -= (c.t - 0.4) * 14 * dt; m.rotation.z += dt * 1.6; m.visible = c.t < 1.2; } else { b.s = Math.min(1, b.s + dt * 5); m.visible = true; m.rotation.z = 0; m.scale.setScalar(0.3 + b.s * 0.7); const q = c ? 0.045 : 0; m.position.set(Math.floor(m.position.x) + 0.5 + Math.sin(t * 60 + b.y) * q, b.y - (c ? 0.05 : 0), 0); } }
    this.jets.forEach((j, i) => { const c = w.jets[i], s = near(c.x) ? w.jetState(c) : 0; j.update(s, t, dt); if (s === 2 && Math.random() < dt * 20) this.burst(c.x, c.y + Math.random() * c.h, 1, { color: [0xffd050, 0xff7a20], speed: 2, size: 0.13, life: 0.5, grav: -6, up: 2 }); });
    this.winds.forEach((j, i) => { const c = w.winds[i]; j.root.visible = near(c.x0); j.update(t); if (j.root.visible && Math.random() < dt * 12) this.burst(c.x0 + Math.random() * (c.x1 - c.x0), Math.max(0, c.y0) + Math.random() * 3, 1, { color: [0xffc4d8, 0xffffff, 0x9fe8c0], speed: 0.6, size: 0.12, life: 1.3, grav: -9, up: 4 }); });
    this.track(this.foes, w.enemies, (e) => makeCreature(e.type, this.theme), (e, m) => {
      const boss = !!ENEMY[e.type].boss;
      const vis = Math.abs(e.x - this.look.x) < Math.tan(FOV * Math.PI / 360) * this.cam.aspect * this.zoom + 3.5 || boss; m.root.visible = vis; for (const x of m.extras || []) x.visible = vis && !e.dead; if (!vis) return; m.root.position.set(e.x, e.y, 0); m.update(e, t, dt);
      if (e.dead && !boss) { m.root.rotation.z += dt * 9 * -Math.sign(e.vx || 1); m.root.position.z = Math.min(3, e.deadT * 4); m.root.scale.setScalar(Math.max(0.05, 1 - Math.max(0, e.deadT - 0.6) * 1.6)); }
      if (e.dead && boss && Math.random() < dt * 30) this.burst(e.x + (Math.random() - 0.5) * 3, e.y + Math.random() * 3, 2, { color: [0xfff0a0, 0xffffff, 0x7fe8d8], speed: 3, size: 0.25, life: 0.8, grav: -3, star: true });
      if (e.dead && boss) m.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, e.deadT - 1.3) * 0.8));
    });
    this.track(this.items, w.items, (e) => P.makeItem(e.kind), (e, m) => { m.root.position.set(e.x, e.y + Math.sin(t * 3) * 0.05, 0.1); m.update(t); });
    this.track(this.shots, w.shots, (e) => P.makeShot(e.kind, this.theme), (e, m) => { if (e.kind === 'wave') m.root.scale.x = Math.sign(e.vx); m.root.position.set(e.x, e.y, 0.2); if (Math.random() < dt * 40) this.burst(e.x, e.y, 1, { color: e.kind === 'wave' ? this.theme === 'crypt' ? [0xff4a6a, 0xffc0d0] : [0xffb060, 0xe8c8a0] : e.kind === 'fire' ? [0xff8a20, 0xffd050, 0xd83a10] : [0xffe27a, 0xffffff], speed: 1, size: 0.14, life: 0.4, grav: -2, up: 0, star: e.kind !== 'fire', z: -0.5 }); });
  }
  track(map, list, make, update) {
    const seen = new Set(); for (const e of list) { let m = map.get(e.id); if (!m) { m = make(e); this.dyn.add(m.root, ...(m.extras || [])); map.set(e.id, m); } seen.add(e.id); update(e, m); }
    for (const [id, m] of map) if (!seen.has(id)) { this.dyn.remove(m.root, ...(m.extras || [])); if (m.dispose) m.dispose(); else m.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); map.delete(id); }
  }

  on(e) {
    const { x, y } = e, S = { slime: [0x35b8ff, 0xa8e8ff], goblin: [0x77b83c, 0xb5412d], bat: [0x7b3fa8, 0xc05ad0], skeleton: [0xf4ead0, 0xcdbf9c], orc: [0x6f8f5e, 0x7d8699], wraith: [0x8a9cff, 0xc9f4ff], imp: [0xe8502a, 0xffb03a], dragon: [0x159a8c, 0xf4c95d] };
    ({
      jump: () => this.burst(x, y + 0.05, 5, { color: [0xfff3d6], speed: 2, size: 0.13, life: 0.35, grav: 0, up: 0.3 }),
      land: () => this.burst(x, y + 0.05, 8, { color: [0xfff3d6, 0xe8dcc0], speed: 3, size: 0.14, life: 0.4, grav: 0, up: 0.3 }),
      coin: () => this.burst(x, y, 7, { color: [0xffe27a, 0xffffff], speed: 3.4, size: 0.13, life: 0.45, grav: 4, star: true }),
      page: () => { this.burst(x, y, 34, { color: [0xffe27a, 0xffffff, 0xff9ae0, 0x8fd8ff], speed: 7, size: 0.22, life: 1, grav: 7, star: true }); this.ring(x, y, 0xffe27a, 3.4); },
      power: () => { this.burst(x, y + 0.4, 22, { color: e.kind === 'heart' ? [0xff5a7a, 0xffc0cc] : [0xffb030, 0xfff0a0], speed: 5, size: 0.18, life: 0.7, grav: 3, star: true }); this.ring(x, y + 0.4, 0xffffff, 2.4); },
      stomp: () => { this.ring(x, y, 0xffffff, 1.7, true); this.burst(x, y, 6, { color: [0xffe27a], speed: 5, size: 0.16, life: 0.35, grav: 0, star: true }); this.shake = Math.max(this.shake, 0.07); },
      kill: () => { this.burst(x, y, 16, { color: S[e.kind] || [0xffffff], speed: 6, size: 0.2, life: 0.6 }); this.ring(x, y, 0xfff6d0, 1.8); this.shake = Math.max(this.shake, 0.1); },
      hit: () => this.burst(x, y, 10, { color: [0xffe27a, 0xffffff], speed: 5, size: 0.18, life: 0.4, star: true }),
      bones: () => this.burst(x, y, 10, { color: [0xf4ead0], speed: 4, size: 0.12, life: 0.5 }),
      clang: () => { this.burst(x, y, 10, { color: [0xffffff, 0xffe27a], speed: 6, size: 0.12, life: 0.3, star: true }); this.shake = 0.06; },
      puff: () => this.burst(x, y, 10, { color: [0xffa040, 0xfff0a0, 0x807080], speed: 3, size: 0.18, life: 0.4, grav: -2 }),
      hurt: () => { this.burst(x, y, 12, { color: [0xff5a5a, 0xffffff], speed: 5, size: 0.17, life: 0.5, star: true }); this.shake = 0.28; },
      die: () => { this.shake = 0.35; if (y < 1.2) this.burst(x, 0.3, 26, { color: this.TH.hot || this.world.tile(Math.floor(x), 0) === T.LAVA ? [0xff7a20, 0xffd050] : [0x7fe0ea, 0xffffff], speed: 5, size: 0.24, life: 0.9, up: 8 }); },
      respawn: () => { this.snap(); this.ring(x, y + 0.8, 0xffe27a, 2.5); this.burst(x, y + 0.8, 18, { color: [0xffe27a, 0xffffff], star: true, grav: 0, up: 0 }); },
      checkpoint: () => { this.ring(x + 0.4, y + 2, 0xffc860, 3); this.burst(x + 0.4, y + 2, 20, { color: [0xffc860, 0xfff0c0], speed: 5, star: true, grav: 4 }); },
      spring: () => { this.ring(x, y + 0.6, 0xffffff, 2, true); this.shake = 0.05; },
      bump: () => { const k = e.tx + ',' + e.ty, b = this.blocks.get(k); if (!b) return; const m = P.makeUsed(); m.position.copy(b.m.position); this.dyn.remove(b.m); this.dyn.add(m); this.blocks.set(k, { m, t: 0, y: b.y }); },
      break: () => { const k = e.tx + ',' + e.ty, b = this.blocks.get(k); if (b) { this.dyn.remove(b.m); this.blocks.delete(k); } this.burst(x, y, 14, { color: [this.TH.brick[0], this.TH.brick[2]], speed: 5, size: 0.15, life: 0.8, grav: 24, up: 4, chunk: true }); this.shake = 0.09; },
      crack: () => this.burst(x, y - 0.4, 4, { color: [this.TH.brick[0], this.TH.brick[2]], speed: 2, size: 0.1, life: 0.5, up: 0, chunk: true }),
      crumble: () => this.burst(x, y, 7, { color: [this.TH.brick[0], this.TH.brick[2]], speed: 3, size: 0.14, life: 0.7, grav: 20, chunk: true }),
      regrow: () => { const b = this.crumbs.get(e.tx + ',' + e.ty); if (b) { b.m.position.set(e.tx + 0.5, b.y, 0); b.s = 0; } this.burst(x, y + 0.4, 4, { color: [0xffffff], speed: 1.5, size: 0.1, life: 0.4, grav: 0, up: 0, star: true }); },
      bosshit: () => { this.ring(x, y, 0xffffff, 3.5); this.burst(x, y, 24, { color: [0xffe27a, 0xffffff, 0x159a8c], speed: 8, size: 0.24, life: 0.6, star: true }); this.shake = 0.3; },
      roar: () => { this.shake = 0.4; this.ring(x, y + 2.8, 0xffb060, 6); }, slam: () => { this.shake = 0.4; this.burst(x, y + 0.1, 26, { color: [this.TH.cap, this.TH.brick[0]], speed: 6, size: 0.3, life: 0.6, grav: 2, up: 1 }); this.ring(x, y + 0.1, 0xffe0c0, 4.5, true); },
      bossdead: () => { this.shake = 0.7; for (let i = 0; i < 3; i++) this.ring(x, y + i * 0.6, [0xffffff, 0xffe27a, 0x7fe8d8][i], 4 + i * 2); this.burst(x, y, 70, { color: [0xffe27a, 0xffffff, 0xff9ae0, 0x7fe8d8], speed: 11, size: 0.3, life: 1.5, grav: 6, star: true }); },
      win: () => { this.ring(x, y + 1.6, 0xffffff, 4); this.burst(x, y + 1.6, 60, { color: [0xffe27a, 0xff9ae0, 0x8fd8ff, 0xffffff], speed: 9, size: 0.24, life: 1.5, grav: 5, star: true }); },
    })[e.type]?.();
  }
}
