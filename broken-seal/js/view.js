// Draws the world the rules describe. Reads the simulation, never changes it.
import * as THREE from 'three';
import { T, ENEMY, WEAPON } from './sim.js';
import { Post } from './post.js';
import { joint } from './kit.js';
import { makeHero } from './hero.js';
import { makeCreature } from './creatures.js';
import { halo } from './kit.js';
import * as P from './props.js';
import { buildScenery, THEMES } from './scenery.js';
import { clay } from './kit.js';
import { light, setMood } from './toon.js';

// shot trails: colours, puffs per second, size, gravity, round instead of star
const TRAIL = { wave: [[0xffb060, 0xe8c8a0], 40], comet: [[0xffe27a, 0xffffff, 0xff9030], 55], ember: [[0xff8a20, 0xffd050, 0xd83a10], 55, 0.17, -4, 1], frost: [[0xbff4ff, 0xffffff, 0x6fd8ff], 45, 0.13, 3], storm: [[0xc8a0ff, 0xfff8d8, 0x8a5cff], 90, 0.15, 0], gale: [[0xa8ffd0, 0x4fe89a, 0xffffff], 25, 0.11, 0, 1], moon: [[0xdfe8ff, 0xffe27a, 0x9fb4ff], 45, 0.13, 0], fire: [[0xff8a20, 0xffd050, 0xd83a10], 40, 0.14, -2, 1], bubble: [[0xc8ffb0], 5, 0.08, -2, 1], snow: [[0xffffff, 0xdfeaf8], 30, 0.13, 6, 1], icicle: [[0xffffff, 0xbfeeff], 25, 0.1, 6, 1], feather: [[0x9fd0ff, 0xffffff], 14, 0.08, 2, 1], acorn: [[0x9ad04a], 12, 0.1, 6, 1], web: [[0xffffff], 14, 0.08, 4, 1] };
const PUFF = { acorn: [0xc98a3a, 0x6e4a2a, 0x9ad04a], bubble: [0xc8ffb0, 0xffffff], web: [0xffffff, 0xd8c8ff], feather: [0x5f9ad8, 0xffffff], snow: [0xffffff, 0xdfeaf8], icicle: [0xbfeeff, 0xffffff], wave: [0xffe0b0, 0xffffff] };
const blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(.05,.02,.1,.42*(1.-smoothstep(.15,1.,length(u)))); }' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOV = 34, GLOW = { woods: 0.4, marsh: 0.6, caves: 0.8, sky: 0.35, canyon: 0.3, snow: 0.35, ruins: 0.12, crypt: 0.8, forge: 0.65, keep: 0.65 }; // strength of the finishing glow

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
    this.blobs = [...Array(14)].map(() => { const m = new THREE.Mesh(blobGeo, blobMat); m.visible = false; m.renderOrder = 1; D.add(m); return m; });
    this.portal = world.goal && P.makePortal(); if (this.portal) put(this.portal.root, world.goal.x, world.goal.y, -1.0);
    this.foes = new Map(); this.items = new Map(); this.shots = new Map(); this.hazards = new Map(); this.ices = new Map(); this.usedBox = P.makeUsed(); this.myst = myst; for (const q of this.parts) q.life = 0;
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
      const tp = this.tp ||= { ...p, vx: 0, vy: 0, ground: true, dir: 0.42, yo: null, hurtT: 0, inv: 0, power: 'comet', pose: 1, z: 1.15, scale: 1.3 }; tp.x = 7.15; tp.y = 3; this.hero.update(tp, t, dt, null);
    } else this.sync(w, t, dt);

    // particles
    const o = this.tmp ||= new THREE.Object3D(); const zero = this.z0 ||= new THREE.Matrix4().makeScale(0, 0, 0);
    const MS = [this.pm, this.sm, this.cm]; this.parts.forEach((q, i) => { if (q.life > 0) { q.life -= dt; q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.kind === 2 ? q.spin * q.life * 2 : 0, 0, q.spin * q.life * 3); o.scale.setScalar(Math.max(0, q.size * Math.min(1, q.life / q.max * 1.6))); o.updateMatrix(); MS.forEach((m, k) => m.setMatrixAt(i, k === q.kind ? o.matrix : zero)); MS[q.kind].setColorAt(i, q.c); } else MS.forEach((m) => m.setMatrixAt(i, zero)); });
    const live = this.parts.some((q) => q.life > 0); for (const m of MS) { m.count = live ? this.N : 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    for (const m of this.rings) if (m.life > 0) { m.life -= dt * 2.6; m.scale.setScalar(m.size * (1 - m.life * m.life * 0.85)); m.material.opacity = Math.max(0, m.life) * 0.8; m.visible = m.life > 0; }
    const [, up, , dz] = this.TH.dust;
    this.dust.forEach((d, i) => { d.y += up * d.s * dt; d.x += Math.sin(t * 0.8 + d.p) * dt * 0.5 - dt * 0.35; const wx = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a)); d.x = wx(d.x, this.look.x - 20, this.look.x + 20); d.y = wx(d.y, this.look.y - 8, this.look.y + 9); o.position.set(d.x, d.y, d.z); o.rotation.set(t * d.s + d.p, t * 0.7 + d.p, d.p); o.scale.setScalar(d.s * dz); o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); }); this.dm.instanceMatrix.needsUpdate = true;
    if (!this.quality) { this.r.shadowMap.autoUpdate = false; this.odd = !this.odd; if (this.odd) this.r.shadowMap.needsUpdate = true; } // slow devices redraw shadows every other frame
    this.camera(w, p, dt, t); this.r.render(this.scene, this.cam); if (this.quality) (this.post ||= new Post(this.r)).run(GLOW[this.theme] ?? 0.6);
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
      // thumbs cover the bottom corners of a phone on its side, so the ground sits higher there
      const side = c.aspect > 1.2 && document.body.classList.contains('touch'); if (side) ty = Math.max(3.6, this.baseY + 1.0);
      // boss fights: hold both fighters in frame, pulling back as they part; a tall phone keeps Malik and leans toward the boss
      if (a) { const k = Math.tan(FOV * Math.PI / 360), b = w.enemies.find((e) => ENEMY[e.type].boss && !e.dead), bx = b ? b.x : a.mid, gap = Math.abs(bx - p.x) / 2 + 3.4, max = c.aspect > 1.2 ? 15 : Math.max(7.4, k * c.aspect * this.dist);
        const half = Math.min(max, Math.max(gap, c.aspect > 1.2 ? 10.4 : k * c.aspect * this.dist)), lean = Math.max(0, half - 2.2); D = half / (k * c.aspect); tx = Math.max(p.x - lean, Math.min(p.x + lean, (p.x + bx) / 2)); const lo = a.x0 + half - 1, hi = a.x1 - half + 1; tx = lo < hi ? Math.max(lo, Math.min(hi, tx)) : a.mid; ty = a.floor + (side ? k * D * 0.24 : c.aspect > 1.2 ? Math.max(3.7, k * D - 2.9) : k * D * 0.3);
        this.off = b && Math.abs(b.x - this.look.x) > half + b.w * 0.4 ? Math.sign(b.x - this.look.x) : 0; } else this.off = 0;
      if (w.state === 'won') { tx = p.x; ty = p.y + 1.7; D = this.dist * 0.6; }
      if (w.state === 'dying') { tx = this.look.x; ty = this.look.y; }
      this.zoom += (D - this.zoom) * (1 - Math.exp(-dt * 2.5)); if (!this.zoom || this.zoom < 5) this.zoom = D;
      const hx = Math.tan(FOV * Math.PI / 360) * c.aspect * D; tx = Math.max(Math.min(hx - 2, w.w / 2), Math.min(w.w - hx + 2, tx));
      this.look.x += (tx - this.look.x) * (1 - Math.exp(-dt * (a ? 3.5 : 7))); this.look.y += (ty - this.look.y) * (1 - Math.exp(-dt * 5));
      this.shake *= Math.exp(-dt * 7); const k = calm ? 0 : this.shake;
      c.position.set(this.look.x + Math.sin(t * 71) * k, this.look.y + 2.3 + Math.cos(t * 83) * k, this.zoom); c.lookAt(this.look.x + Math.sin(t * 71) * k, this.look.y, 0);
    }
    const lx = this.look.x, ly = this.look.y; this.sun.position.set(lx - 9, ly + 17, 15); this.sun.target.position.set(lx, ly - 3, -1); this.scenery.sky.position.set(c.position.x, 2, 0);
  }

  sync(w, t, dt) {
    this.shade(w); this.popping(dt);
    const p = w.p, near = (x) => Math.abs(x - this.look.x) < 24; this.hero.update(p, t, dt, w);
    if (p.ground && Math.abs(p.vx) > 6 && Math.random() < dt * 16) this.burst(p.x - p.dir * 0.3, p.y + 0.08, 1, { color: [0xfff3d6, 0xe8dcc0], speed: 1.2, size: 0.13, life: 0.4, grav: -1, up: 0.6 });
    // speed lines behind a dash, sparks under a pound, dust on a wall
    if (p.dashT > 0) this.burst(p.x - p.dir * 0.4, p.y + 0.25 + Math.random() * 1.2, 2, { color: [0xffb030, 0xffffff, 0xe0303a], speed: 0.4, size: 0.17, life: 0.32, grav: 0, up: 0, star: true });
    if (p.pound > 0.14) this.burst(p.x + (Math.random() - 0.5) * 0.7, p.y + 1.2 + Math.random() * 0.6, 2, { color: [0xffe27a, 0xffffff], speed: 0.4, size: 0.15, life: 0.3, grav: 0, up: 0, star: true });
    if (p.slide && Math.random() < dt * 40) this.burst(p.x + p.slide * 0.34, p.y + 0.2 + Math.random() * 0.4, 1, { color: [0xfff3d6, 0xe8dcc0], speed: 1, size: 0.12, life: 0.4, grav: -1, up: 0.6 });
    for (const e of w.enemies) if (e.mode === 'slide' && !e.dead && Math.random() < dt * 40) this.burst(e.x - e.dir * 0.4, e.y + 0.1, 1, { color: [0xfff3d6, 0xffe27a], speed: 1.4, size: 0.13, life: 0.35, grav: -1, up: 0.8 });
    if (p.yo && p.yo.n !== 2 && Math.random() < dt * 40) { const q = w.yoyoPos(); this.burst(q.x, q.y, 1, { color: [0xfff3c8, 0xffc060], speed: 0.6, size: 0.09, life: 0.22, grav: 0, up: 0 }); }
    w.coins.forEach((c, i) => { const m = this.stars[i]; m.visible = !c.got && near(c.x); m.rotation.y = t * 3 + c.x * 0.4; m.position.y = c.y + Math.sin(t * 3 + c.x) * 0.05; });
    w.pages.forEach((c, i) => { const m = this.pages[i]; m.root.visible = !c.got && near(c.x); if (m.root.visible) m.update(t); });
    w.platforms.forEach((m, i) => { const b = this.movers[i]; b.root.position.set(m.x, m.y, 0); b.root.rotation.z = Math.sin(t * 2 + i) * 0.015; b.update(t); });
    w.checkpoints.forEach((c, i) => this.lamps[i].update(c, t, dt)); w.springs.forEach((s, i) => this.springs[i].update(s));
    if (this.portal) { this.portal.root.visible = w.goal.open || !w.arena; this.portal.update(w.goal.open, t, dt); if (w.goal.open && near(w.goal.x) && Math.random() < dt * 14) this.burst(w.goal.x + (Math.random() - 0.5) * 2, w.goal.y + 0.4 + Math.random() * 2, 1, { color: [0xffe27a, 0xff9ae0, 0x8fd8ff], speed: 0.6, size: 0.12, life: 1.1, grav: -2, star: true }); }
    for (const b of this.blocks.values()) { b.t += dt; const k = b.t < 0.3 ? Math.sin(b.t / 0.3 * Math.PI) * 0.35 : b.q ? Math.sin(t * 3 + b.m.position.x) * 0.02 : 0; b.m.position.y = b.y + k; }
    for (const [k, b] of this.crumbs) { const c = w.crumbs[k], m = b.m; if (c?.gone) { b.s = 0; m.position.y -= (c.t - 0.4) * 14 * dt; m.rotation.z += dt * 1.6; m.visible = c.t < 1.2; } else { b.s = Math.min(1, b.s + dt * 5); m.visible = true; m.rotation.z = 0; m.scale.setScalar(0.3 + b.s * 0.7); const q = c ? 0.045 : 0; m.position.set(Math.floor(m.position.x) + 0.5 + Math.sin(t * 60 + b.y) * q, b.y - (c ? 0.05 : 0), 0); } }
    this.jets.forEach((j, i) => { const c = w.jets[i], s = near(c.x) ? w.jetState(c) : 0; j.update(s, t, dt); if (s === 2 && Math.random() < dt * 20) this.burst(c.x, c.y + Math.random() * c.h, 1, { color: [0xffd050, 0xff7a20], speed: 2, size: 0.13, life: 0.5, grav: -6, up: 2 }); });
    this.winds.forEach((j, i) => { const c = w.winds[i]; j.root.visible = near(c.x0); j.update(t); if (j.root.visible && Math.random() < dt * 12) this.burst(c.x0 + Math.random() * (c.x1 - c.x0), Math.max(0, c.y0) + Math.random() * 3, 1, { color: [0xffc4d8, 0xffffff, 0x9fe8c0], speed: 0.6, size: 0.12, life: 1.3, grav: -9, up: 4 }); });
    this.track(this.foes, w.enemies, (e) => { const m = makeCreature(e.type, this.theme); m.k = ENEMY[e.type].boss ? 0 : e.k || 1; if (m.k) m.root.scale.setScalar(m.k); if (e.elite) { m.au = halo(0xffc83a, e.h * 2.3, 0.6); m.au.position.set(0, e.h * 0.42, -0.5); m.root.add(m.au); } return m; }, (e, m) => {
      const boss = !!ENEMY[e.type].boss;
      const vis = Math.abs(e.x - this.look.x) < Math.tan(FOV * Math.PI / 360) * this.cam.aspect * this.zoom + 3.5 || boss; m.root.visible = vis; for (const x of m.extras || []) x.visible = vis && !e.dead; if (!vis) return; m.root.position.set(e.x, e.y, 0); if (e.frozen > 0) { if (!e.wasIce) { e.wasIce = true; m.update(e, t, dt); } } else { e.wasIce = false; m.update(e, t, dt, w); }
      if (e.dead && !boss) { m.root.rotation.z += dt * 9 * -Math.sign(e.vx || 1); m.root.position.z = Math.min(3, e.deadT * 4); m.root.scale.setScalar(m.k * Math.max(0.05, 1 - Math.max(0, e.deadT - 0.6) * 1.6)); }
      if (m.au) { m.au.material.opacity = 0.5 + Math.sin(t * 5) * 0.15; if (Math.random() < dt * 8) this.burst(e.x + (Math.random() - 0.5) * e.w * 2, e.y + Math.random() * e.h, 1, { color: [0xffe27a, 0xffffff], speed: 0.5, size: 0.13, life: 0.6, grav: -1.5, up: 0, star: true, z: 0.8 }); }
      if (e.dead && boss && Math.random() < dt * 30) this.burst(e.x + (Math.random() - 0.5) * 3, e.y + Math.random() * 3, 2, { color: [0xfff0a0, 0xffffff, 0x7fe8d8], speed: 3, size: 0.25, life: 0.8, grav: -3, star: true });
      if (e.dead && boss) m.root.scale.setScalar(Math.max(0.01, 1 - Math.max(0, e.deadT - 1.3) * 0.8));
      if (boss && e.chill > 0 && Math.random() < dt * 24) this.burst(e.x + (Math.random() - 0.5) * e.w * 2, e.y + Math.random() * e.h, 1, { color: [0xbff4ff, 0xffffff], speed: 0.8, size: 0.14, life: 0.7, grav: 2, up: 0, star: true, z: 1 });
    });
    this.track(this.ices, w.enemies.filter((e) => e.frozen > 0 && !e.dead), (e) => ({ root: P.makeIce(e.w, e.h) }), (e, m) => { const k = e.frozen < 0.8 ? 0.05 : 0; m.root.position.set(e.x + Math.sin(t * 60) * k, e.y, 0); });
    this.track(this.hazards, w.hazards, (e) => P.makeHazard(e.kind, e.w, e.h), (e, m) => { m.root.position.set(e.x, e.y, 0.1); m.update(e, t); });
    this.track(this.items, w.items, (e) => P.makeItem(e.kind), (e, m) => { m.root.position.set(e.x, e.y + Math.sin(t * 3) * 0.05, 0.1); m.update(t); });
    this.track(this.shots, w.shots, (e) => P.makeShot(e.kind, this.theme), (e, m) => { m.root.position.set(e.x, e.y, 0.2); m.update?.(e, t); const q = TRAIL[e.kind]; if (q && !(e.wait > 0) && Math.random() < dt * q[1]) this.burst(e.x, e.y, 1, { color: e.kind === 'wave' && this.theme === 'crypt' ? [0xff4a6a, 0xffc0d0] : q[0], speed: 1, size: q[2] || 0.14, life: 0.4, grav: q[3] ?? -2, up: 0, star: !q[4], z: -0.5 }); });
    if (p.web > 0 && Math.random() < dt * 20) this.burst(p.x + (Math.random() - 0.5) * 0.7, p.y + Math.random(), 1, { color: [0xffffff, 0xd8c8ff], speed: 0.4, size: 0.12, life: 0.5, grav: 4, up: 0 });
    const g = w.enemies.find((e) => e.gust); if (g && Math.random() < dt * 60) { const y = w.arena.floor + Math.random() * 3.4; this.burst(g.x + g.gust * (1 + Math.random() * 3), y, 1, { color: [0xffffff, 0xcfeaff], speed: 0.3, size: 0.11, life: 1, grav: 0, up: 0 }); this.parts[(this.pi - 1) % this.N].vx = g.gust * (13 + Math.random() * 7); }
    if (w.arena?.active) for (const e of w.enemies) if (e.type === 'wyrm' && e.mode === 'under' && Math.random() < dt * 30) this.burst(e.x + (Math.random() - 0.5) * 1.6, w.arena.floor + 0.1, 1, { color: [0xff8a20, 0x5a4048], speed: 1.5, size: 0.17, life: 0.6, grav: 8, up: 4, chunk: true });
  }
  // Cards that pop over a head: a mark of surprise, or how many in a row.
  card(key, draw) { const all = this.cards ||= {}; if (all[key]) return all[key]; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (all[key] = t); }
  pop(key, draw, x, y, w, life) { const q = (this.pops ||= []); let s = q.find((s) => s.life <= 0); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); s.renderOrder = 20; this.scene.add(s); q.push(s); } s.material.map = this.card(key, draw); s.material.needsUpdate = true; s.life = s.max = life; s.size = w; s.position.set(x, y, 1.2); s.from = y; s.visible = true; }
  mark(x, y) { this.pop('!', (g) => { g.font = '900 118px "Dela Gothic One", Impact, sans-serif'; g.lineWidth = 22; g.strokeStyle = '#2a1540'; g.strokeText('!', 128, 68); g.fillStyle = '#ffd21c'; g.fillText('!', 128, 68); }, x, y, 1.5, 0.7); }
  count(x, y, n) { this.pop('x' + n, (g) => { g.font = '900 84px "Dela Gothic One", Impact, sans-serif'; g.lineWidth = 20; g.strokeStyle = '#2a1540'; g.strokeText('x' + n, 128, 66); g.fillStyle = n >= 5 ? '#ff7a4a' : '#fff3d3'; g.fillText('x' + n, 128, 66); }, x, y + 0.3, Math.min(3, 1.7 + n * 0.12), 0.95); }
  popping(dt) { for (const s of this.pops || []) if (s.life > 0) { s.life -= dt; const a = 1 - s.life / s.max, k = a < 0.16 ? 0.4 + a / 0.16 * 0.85 : 1.25 - Math.min(0.25, (a - 0.16) * 2); s.scale.set(s.size * k, s.size * k * 0.5, 1); s.position.y = s.from + a * 0.5; s.material.opacity = Math.min(1, s.life / 0.18); s.visible = s.life > 0; } }
  // A soft spot on the ground straight below: shows where a jump will land.
  shade(w) {
    let i = 0; const put = (x, y, r) => { const b = this.blobs[i++]; if (!b) return; const tx = Math.floor(x); let ty = Math.floor(y + 0.05) - 1, fy = -1; for (; ty >= 0; ty--) { const t = w.tile(tx, ty); if (t >= 1 && t <= 6 || t === 9) { fy = ty + 1; break; } if (t === 8) break; } for (const m of w.platforms) if (Math.abs(x - m.x) < m.w / 2 && m.y <= y + 0.1 && m.y > fy) fy = m.y; b.visible = fy >= 0 && y - fy < 9; if (b.visible) { const k = Math.max(0.35, 1 - (y - fy) * 0.09); b.position.set(x, fy + 0.03, 0); b.scale.set(r * k, 1, r * 0.62 * k); } };
    if (w.state !== 'dying') put(w.p.x, w.p.y, 0.62); for (const e of w.enemies) if (!e.dead && e.mode !== 'under' && Math.abs(e.x - this.look.x) < 17) put(e.x, e.y, e.w * 1.5 + 0.1); for (; i < this.blobs.length; i++) this.blobs[i].visible = false;
  }
  track(map, list, make, update) {
    const seen = new Set(); for (const e of list) { let m = map.get(e.id); if (!m) { m = make(e); this.dyn.add(m.root, ...(m.extras || [])); map.set(e.id, m); } seen.add(e.id); update(e, m); }
    for (const [id, m] of map) if (!seen.has(id)) { this.dyn.remove(m.root, ...(m.extras || [])); if (m.dispose) m.dispose(); else m.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); map.delete(id); }
  }

  on(e) {
    const { x, y } = e, S = { slime: [0x35b8ff, 0xa8e8ff], goblin: [0x77b83c, 0xb5412d], bat: [0x7b3fa8, 0xc05ad0], skeleton: [0xf4ead0, 0xcdbf9c], orc: [0x6f8f5e, 0x7d8699], wraith: [0x8a9cff, 0xc9f4ff], imp: [0xe8502a, 0xffb03a], shellback: [0x3f9a8c, 0xe08a4a], thornbud: [0xe86aa0, 0x4f9a3c], dragon: [0x159a8c, 0xf4c95d], treant: [0x86cc3e, 0x8a5c3a], toad: [0x6fa33a, 0xff8ac0], spider: [0x8f5ae0, 0x66f0ff], griffin: [0x5f9ad8, 0xffffff, 0xf0c878], yeti: [0xffffff, 0xc4d8f0], golem: [0xd8a868, 0x3ff0d0], wyrm: [0xff7a1c, 0xffe27a, 0x4a3542] }, W = WEAPON[e.kind], tint = W ? [W.color, 0xffffff] : null;
    ({
      dash: () => { this.burst(x - e.dir * 0.3, y, 12, { color: [0xffffff, 0xffd070], speed: 2.4, size: 0.16, life: 0.35, grav: 0, up: 0, star: true }); this.ring(x, y, 0xffe0a0, 1.5); },
      walljump: () => { this.burst(x, y, 8, { color: [0xfff3d6, 0xe8dcc0], speed: 3, size: 0.15, life: 0.35, grav: 2, up: 0.5 }); this.ring(x, y, 0xffffff, 1.1); },
      pound: () => this.ring(x, y, 0xffe27a, 1.6), quake: () => { this.shake = Math.max(this.shake, 0.22); this.ring(x, y + 0.08, 0xffe0a0, 3.4, true); this.ring(x, y + 0.12, 0xffffff, 2, true); this.burst(x, y + 0.1, 22, { color: [0xfff3d6, 0xe8dcc0, 0xffe27a], speed: 6, size: 0.18, life: 0.5, grav: 6, up: 1.5 }); },
      spin: () => this.ring(x, y, 0xffb030, 2.7), thump: () => { this.shake = Math.max(this.shake, 0.16); this.burst(x, y + 0.1, 14, { color: [this.TH.cap, this.TH.brick[0]], speed: 4, size: 0.18, life: 0.5, grav: 8, up: 2, chunk: true }); }, notice: () => this.mark(x, y + 0.45), chain: () => this.count(x, y, e.n),
      knock: () => this.burst(x, y, 6, { color: [0xffffff, 0xffe27a], speed: 4, size: 0.12, life: 0.3, star: true }), kick: () => { this.ring(x, y, 0xffffff, 1.6); this.burst(x, y, 10, { color: [0xffe27a, 0xffffff], speed: 6, size: 0.15, life: 0.35, star: true }); },
      fade: () => this.burst(x, y, 14, { color: [0x8a9cff, 0xc9f4ff], speed: 2, size: 0.17, life: 0.6, grav: -1.5, up: 0.4 }), swing: () => { if (e.y !== undefined) this.burst(x, y, 4, { color: [0xffffff], speed: 3, size: 0.1, life: 0.22, grav: 0, up: 0, star: true }); },
      jump: () => this.burst(x, y + 0.05, 5, { color: [0xfff3d6], speed: 2, size: 0.13, life: 0.35, grav: 0, up: 0.3 }),
      land: () => this.burst(x, y + 0.05, 8, { color: [0xfff3d6, 0xe8dcc0], speed: 3, size: 0.14, life: 0.4, grav: 0, up: 0.3 }),
      coin: () => this.burst(x, y, 7, { color: [0xffe27a, 0xffffff], speed: 3.4, size: 0.13, life: 0.45, grav: 4, star: true }),
      page: () => { this.burst(x, y, 34, { color: [0xffe27a, 0xffffff, 0xff9ae0, 0x8fd8ff], speed: 7, size: 0.22, life: 1, grav: 7, star: true }); this.ring(x, y, 0xffe27a, 3.4); },
      power: () => { this.burst(x, y + 0.4, 22, { color: e.kind === 'heart' ? [0xff5a7a, 0xffc0cc] : tint, speed: 5, size: 0.18, life: 0.7, grav: 3, star: true }); this.ring(x, y + 0.4, W ? W.color : 0xffffff, 3); if (W) this.ring(x, y + 0.4, 0xffffff, 1.8); },
      stomp: () => { this.ring(x, y, 0xffffff, 1.7, true); this.burst(x, y, 6, { color: [0xffe27a], speed: 5, size: 0.16, life: 0.35, grav: 0, star: true }); this.shake = Math.max(this.shake, 0.07); },
      kill: () => { this.burst(x, y, 16, { color: S[e.kind] || [0xffffff], speed: 6, size: 0.2, life: 0.6 }); this.ring(x, y, 0xfff6d0, 1.8); this.shake = Math.max(this.shake, 0.1); },
      hit: () => this.burst(x, y, 10, { color: [0xffe27a, 0xffffff], speed: 5, size: 0.18, life: 0.4, star: true }),
      bones: () => this.burst(x, y, 10, { color: [0xf4ead0], speed: 4, size: 0.12, life: 0.5 }),
      clang: () => { this.burst(x, y, 10, { color: [0xffffff, 0xffe27a], speed: 6, size: 0.12, life: 0.3, star: true }); this.shake = 0.06; },
      shoot: () => { this.burst(x, y, 5, { color: tint, speed: 3.5, size: 0.14, life: 0.25, grav: 0, up: 0, star: true }); this.ring(x, y, W.color, e.kind === 'storm' ? 1.4 : 0.8); if (e.kind === 'storm') this.shake = Math.max(this.shake, 0.06); },
      pop: () => { this.burst(x, y, 9, { color: tint || [0xffffff], speed: 5, size: 0.16, life: 0.35, grav: 0, up: 0, star: true }); this.ring(x, y, tint?.[0] || 0xffffff, 1.1); },
      blast: () => { this.burst(x, y, 18, { color: [0xff5a10, 0xffb030, 0xfff0a0], speed: 6, size: 0.26, life: 0.45, grav: -3, up: 0 }); this.ring(x, y, 0xffa030, 1.9); this.shake = Math.max(this.shake, 0.08); }, hop: () => this.burst(x, y - 0.2, 4, { color: [0xff8a20, 0xffe27a], speed: 2, size: 0.12, life: 0.3 }),
      freeze: () => { this.burst(x, y, 16, { color: [0xbff4ff, 0xffffff], speed: 4, size: 0.16, life: 0.6, grav: 4, star: true }); this.ring(x, y, 0x8fe4ff, 1.8); }, shatter: () => { this.burst(x, y, 26, { color: [0xbff4ff, 0xffffff, 0x6fd0ff], speed: 8, size: 0.17, life: 0.8, grav: 18, up: 3, chunk: true }); this.ring(x, y, 0xffffff, 2.4); this.shake = 0.12; },
      lost: () => this.burst(x, y, 16, { color: tint, speed: 6, size: 0.2, life: 0.7, grav: 10, star: true }), refill: () => { const k = e.tx + ',' + e.ty, b = this.blocks.get(k); if (!b) return; const m = this.myst.clone(); m.position.copy(b.m.position); this.dyn.remove(b.m); this.dyn.add(m); this.blocks.set(k, { m, t: 9, y: b.y, q: true }); },
      webbed: () => { this.burst(x, y, 14, { color: [0xffffff, 0xd8c8ff], speed: 3, size: 0.14, life: 0.6, grav: 2 }); this.ring(x, y, 0xffffff, 1.3); }, erupt: () => { this.shake = Math.max(this.shake, 0.14); this.burst(x, y + 0.2, 10, { color: e.kind === 'root' ? [0x7a5234, 0x9ad04a] : [0xff7a1c, 0x4a3542], speed: 5, size: 0.17, life: 0.7, grav: 18, up: 6, chunk: true }); },
      burst: () => { this.shake = 0.3; this.burst(x, y + 0.2, 34, { color: [0xff7a1c, 0xffd050, 0x4a3542], speed: 8, size: 0.24, life: 0.9, grav: 18, up: 7, chunk: true }); this.ring(x, y + 0.1, 0xff9a3a, 3.4, true); }, rumble: () => { this.shake = Math.max(this.shake, 0.12); }, blub: () => this.burst(x, y, 7, { color: [0xc8ffb0, 0xffffff], speed: 2, size: 0.12, life: 0.4, grav: -2 }),
      puff: () => this.burst(x, y, 10, { color: PUFF[e.kind] || [0xffa040, 0xfff0a0, 0x807080], speed: 3, size: 0.18, life: 0.4, grav: -2 }),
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
      bosshit: () => { this.ring(x, y, 0xffffff, e.light ? 1.8 : 3.5); this.burst(x, y, e.light ? 8 : 24, { color: [0xffe27a, 0xffffff], speed: 8, size: e.light ? 0.17 : 0.24, life: 0.6, star: true }); this.shake = Math.max(this.shake, e.light ? 0.1 : 0.3); },
      roar: () => { this.shake = 0.4; this.ring(x, y + 2, 0xffb060, 6); }, slam: () => { this.shake = 0.4; this.burst(x, y + 0.1, 26, { color: [this.TH.cap, this.TH.brick[0]], speed: 6, size: 0.3, life: 0.6, grav: 2, up: 1 }); this.ring(x, y + 0.1, 0xffe0c0, 4.5, true); },
      bossdead: () => { this.shake = 0.7; for (let i = 0; i < 3; i++) this.ring(x, y + i * 0.6, [0xffffff, 0xffe27a, 0x7fe8d8][i], 4 + i * 2); this.burst(x, y, 70, { color: [0xffe27a, 0xffffff, 0xff9ae0, 0x7fe8d8], speed: 11, size: 0.3, life: 1.5, grav: 6, star: true }); },
      win: () => { this.ring(x, y + 1.6, 0xffffff, 4); this.burst(x, y + 1.6, 60, { color: [0xffe27a, 0xff9ae0, 0x8fd8ff, 0xffffff], speed: 9, size: 0.24, life: 1.5, grav: 5, star: true }); },
    })[e.type]?.();
  }
}
