// Game rules only: no rendering, no DOM. Runs in the browser and in Node tests.
// Units are tiles, y points up. Bodies have x = centre, y = feet, w = half width.

import { think } from './brains.js';

export const T = { AIR: 0, GROUND: 1, STONE: 2, BRICK: 3, MYSTERY: 4, USED: 5, PLANK: 6, SPIKE: 7, LAVA: 8, CRUMBLE: 9 };
export const STEP = 1 / 120;
export const YOYO_TIME = 0.42;
const YOYO_REACH = 3.4;
export const isSolid = (t) => t >= T.GROUND && t <= T.USED;
export const isShelf = (t) => t === T.PLANK || t === T.CRUMBLE; // stand on it, jump up through it
const CRUMBLE_HOLD = 0.5, CRUMBLE_BACK = 3.2;

const RUN = 8, ACCEL = 46, AIR_ACCEL = 34, FRICTION = 52;
const JUMP = 18.5, G_UP = 38, G_CUT = 95, G_DOWN = 55, MAX_FALL = 21;
const COYOTE = 0.1, BUFFER = 0.13;
const DASH = 18, DASH_TIME = 0.16, DASH_COOL = 0.45, SLIDE = 3.4, WALL_X = 8.6, WALL_Y = 17.5, POUND = 27, COMBO_GAP = 0.38, CHAIN = 2.4;
export const SPIN = 2; // which throw of a combo is the full circle

export const ENEMY = {
  slime: { w: 0.45, h: 0.75, hp: 1, speed: 2.4 },
  goblin: { w: 0.4, h: 1.15, hp: 1, speed: 2.2 },
  bat: { w: 0.42, h: 0.6, hp: 1, speed: 2.6, flies: true },
  skeleton: { w: 0.36, h: 1.5, hp: 1, speed: 1.7 },
  orc: { w: 0.6, h: 1.8, hp: 2, speed: 1.4 },
  wraith: { w: 0.4, h: 1.2, hp: 1, speed: 1.9, flies: true },
  imp: { w: 0.36, h: 1.0, hp: 1, speed: 1.6 },
  shellback: { w: 0.5, h: 0.85, hp: 1, speed: 1.5 },
  thornbud: { w: 0.5, h: 1.2, hp: 2, speed: 0 },
  // One guardian per chapter. A stomp or the yo-yo takes 2, a shot takes 1.
  treant: { w: 1.0, h: 3.2, hp: 12, boss: true, name: 'Old Gnarlroot' },
  toad: { w: 1.35, h: 2.1, hp: 12, boss: true, name: 'Bogbelly the Toad' },
  spider: { w: 1.25, h: 1.5, hp: 14, boss: true, name: 'Silkfang the Weaver' },
  griffin: { w: 1.25, h: 2.0, hp: 14, flies: true, boss: true, name: 'Galecrest the Griffin' },
  warlord: { w: 0.9, h: 2.7, hp: 14, speed: 2.2, boss: true, name: 'Grumgar the Warlord' },
  yeti: { w: 1.1, h: 2.8, hp: 16, boss: true, name: 'Rimefur the Yeti' },
  golem: { w: 1.15, h: 3.1, hp: 16, boss: true, name: 'Kharu the Colossus' },
  king: { w: 0.55, h: 2.5, hp: 16, speed: 2, boss: true, name: 'The Hollow King' },
  wyrm: { w: 0.8, h: 1.3, hp: 16, flies: true, boss: true, name: 'Cindermaw the Wyrm' },
  dragon: { w: 1.5, h: 2.7, hp: 20, speed: 0, flies: true, boss: true, name: 'Inkwing the Dragon' },
};

// What the yo-yo can fling. Hold the attack button to keep firing; a hit knocks the power away.
export const WEAPON = {
  comet: { name: 'Comet', tip: 'Quick shots, straight ahead', color: 0xffb030, rate: 0.27, speed: 17, life: 0.95, r: 0.3 },
  ember: { name: 'Ember', tip: 'Fireballs that bounce and burst', color: 0xff5a1e, rate: 0.42, speed: 10.5, life: 2.4, r: 0.32, lift: 2.5, g: 34, bounces: 4 },
  frost: { name: 'Frost', tip: 'Freezes creatures solid, then shatters them', color: 0x5fd8ff, rate: 0.4, speed: 14, life: 0.95, r: 0.32 },
  storm: { name: 'Storm', tip: 'Goes through everything, shields too', color: 0xb58cff, rate: 0.55, speed: 25, life: 0.7, r: 0.38, pierce: true },
  gale: { name: 'Gale', tip: 'Three blades that also cut enemy shots', color: 0x56e39a, rate: 0.48, speed: 14, life: 0.62, r: 0.36, fan: [0, 0.3, -0.3] },
  moon: { name: 'Moon', tip: 'Seeks out the nearest creature', color: 0xe6ecff, rate: 0.46, speed: 11, life: 1.7, r: 0.3, seek: 9 },
};

export class World {
  constructor(level, carry = {}) {
    this.w = level.w; this.h = level.h;
    this.grid = level.grid.slice();
    this.contents = { ...level.contents };
    this.coins = level.coins.map((c, id) => ({ id, x: c[0], y: c[1], got: false }));
    this.pages = level.pages.map((c, id) => ({ id, x: c[0], y: c[1], got: false }));
    this.enemies = level.enemies.map((e, i) => this.makeEnemy(e.type, e.x, e.y, i, e.elite));
    this.nextId = 1000;
    this.platforms = level.platforms.map((p) => ({ ...p, x: p.ax, y: p.ay, dx: 0, dy: 0 }));
    this.springs = level.springs.map((s) => ({ ...s, t: 9 }));
    this.checkpoints = level.checkpoints.map((c) => ({ ...c, lit: false }));
    this.goal = level.goal ? { ...level.goal, open: !level.arena } : null;
    this.arena = level.arena ? { ...level.arena, active: false } : null;
    this.jets = level.jets || []; this.winds = level.winds || []; this.ice = level.ice || []; this.crumbs = {};
    this.items = []; this.shots = []; this.hazards = []; this.events = [];
    this.spawn = { ...level.spawn };
    this.time = 0; this.seed = 7; this.state = 'play'; this.stateT = 0;
    this.lives = carry.lives ?? 3; this.coinCount = 0; this.pageCount = 0; this.kills = 0; this.chain = 0; this.chainT = 0; this.bestChain = 0;
    this.p = this.makePlayer();
    this.p.power = carry.power || null;
  }

  makePlayer() {
    return { x: this.spawn.x, y: this.spawn.y, w: 0.32, h: 1.55, vx: 0, vy: 0, dir: 1, ground: false,
      coyote: 0, buffer: 0, jumping: false, hearts: 3, inv: 0, power: null, gun: 0, shotT: 0, web: 0, yo: null, cool: 0, ride: -1, drop: 0, hurtT: 0,
      dashT: 0, dashC: 0, air: 1, slide: 0, wallT: 0, wallS: 0, lastWall: 0, lock: 0, pound: 0, combo: 0, comboT: 0, hold: false, want: 0 };
  }

  // An elite is bigger, tougher and carries something worth having.
  makeEnemy(type, x, y, id, elite = null, k = elite ? 1.25 : 1) {
    const d = ENEMY[type];
    return { id, type, x, y, homeX: x, homeY: y, w: d.w * k, h: d.h * k, k, elite, hp: d.hp + (elite ? 1 : 0), vx: 0, vy: 0, dir: -1,
      ground: false, wall: 0, t: (id * 0.37) % 1, mode: 'walk', modeT: 0, inv: 0, dead: false, deadT: 0 };
  }

  rnd() { this.seed = (this.seed * 1103515245 + 12345) % 2147483648; return this.seed / 2147483648; }
  emit(type, x, y, extra) { this.events.push({ type, x, y, ...extra }); }
  tile(x, y) {
    if (x < 0 || x >= this.w) return T.STONE;
    if (y < 0 || y >= this.h) return T.AIR;
    return this.grid[y * this.w + x];
  }
  setTile(x, y, t) { this.grid[y * this.w + x] = t; }

  // Moves a body one step against the tiles, one axis at a time.
  move(e, dt) {
    e.wall = 0; e.bumpX = -1;
    e.x += e.vx * dt;
    const y0 = Math.floor(e.y + 0.02), y1 = Math.floor(e.y + e.h - 0.02);
    if (e.vx !== 0) {
      const s = Math.sign(e.vx), tx = Math.floor(e.x + s * e.w);
      for (let ty = y0; ty <= y1; ty++) if (isSolid(this.tile(tx, ty))) {
        e.x = s > 0 ? tx - e.w - 1e-4 : tx + 1 + e.w + 1e-4; e.vx = 0; e.wall = s; break;
      }
    }
    const prevY = e.y;
    e.y += e.vy * dt; e.ground = false; e.onPlank = false;
    const x0 = Math.floor(e.x - e.w + 0.03), x1 = Math.floor(e.x + e.w - 0.03);
    if (e.vy <= 0) {
      const ty = Math.floor(e.y - 1e-4);
      let hit = false, plank = true;
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tile(tx, ty);
        if (isSolid(t)) { hit = true; plank = false; }
        else if (isShelf(t) && prevY >= ty + 1 - 1e-3 && !(e.drop > 0)) hit = true;
      }
      if (hit) { e.y = ty + 1; e.vy = 0; e.ground = true; e.onPlank = plank; }
    } else {
      const ty = Math.floor(e.y + e.h);
      let best = 9;
      for (let tx = x0; tx <= x1; tx++) if (isSolid(this.tile(tx, ty))) {
        const d = Math.abs(tx + 0.5 - e.x);
        if (d < best) { best = d; e.bumpX = tx; e.bumpY = ty; }
      }
      if (best < 9) { e.y = ty - e.h - 1e-4; e.vy = 0; }
    }
  }

  step(input, dt = STEP) {
    this.time += dt; this.stateT += dt; if (this.chain && (this.chainT -= dt) <= 0) this.chain = 0;
    this.movePlatforms(dt);
    if (this.state === 'play') this.stepPlayer(input, dt);
    else if (this.state === 'dying') {
      const p = this.p; p.vy -= 40 * dt; if (this.stateT > 0.35) p.y += p.vy * dt;
      if (this.stateT > 1.5) this.respawn();
    } else if (this.state === 'won') {
      const p = this.p; p.vx = 0; p.vy -= G_DOWN * dt; this.move(p, dt); p.yo = null;
    }
    for (const e of this.enemies) this.stepEnemy(e, dt);
    this.enemies = this.enemies.filter((e) => !(e.dead && e.deadT > (ENEMY[e.type].boss ? 2.6 : 1.2)));
    this.stepShots(dt); this.stepHazards(dt); this.stepCrumbs(dt);
    if (this.state === 'play') this.touch();
    for (const it of this.items) { it.t += dt; it.y = Math.min(it.y + 3 * dt, it.toY); }
    for (const s of this.springs) s.t += dt;
  }

  movePlatforms() {
    for (const m of this.platforms) {
      const k = 0.5 - 0.5 * Math.cos((this.time / m.period + (m.phase || 0)) * Math.PI * 2);
      const nx = m.ax + (m.bx - m.ax) * k, ny = m.ay + (m.by - m.ay) * k;
      m.dx = nx - m.x; m.dy = ny - m.y; m.x = nx; m.y = ny;
    }
  }

  // Loose stones hold for a moment, fall, and grow back once the gap is clear.
  stepCrumbs(dt) {
    const p = this.p;
    for (const [k, c] of Object.entries(this.crumbs)) {
      c.t += dt;
      if (!c.gone && c.t > CRUMBLE_HOLD) { c.gone = true; this.setTile(c.x, c.y, T.AIR); this.emit('crumble', c.x + 0.5, c.y + 0.5, { tx: c.x, ty: c.y }); }
      if (c.t > CRUMBLE_BACK && !(Math.abs(p.x - c.x - 0.5) < 0.6 + p.w && p.y < c.y + 1.1 && p.y + p.h > c.y - 0.1)) { delete this.crumbs[k]; this.setTile(c.x, c.y, T.CRUMBLE); this.emit('regrow', c.x + 0.5, c.y + 0.5, { tx: c.x, ty: c.y }); }
    }
  }

  // Flame jets: 0 is quiet, 1 is the warning, 2 burns.
  jetState(j) { const k = (this.time + (j.phase || 0)) % j.period; return k < 1.1 ? 2 : k > j.period - 0.6 ? 1 : 0; }

  stepPlayer(inp, dt) {
    const p = this.p;
    p.inv = Math.max(0, p.inv - dt); p.cool = Math.max(0, p.cool - dt); p.gun = Math.max(0, p.gun - dt); p.shotT = Math.max(0, p.shotT - dt); p.web = Math.max(0, p.web - dt);
    p.drop = Math.max(0, p.drop - dt); p.hurtT = Math.max(0, p.hurtT - dt);
    p.coyote -= dt; p.buffer -= dt; p.dashC = Math.max(0, p.dashC - dt); p.wallT -= dt; p.lock = Math.max(0, p.lock - dt); p.comboT -= dt; p.hold = !!inp.jump;
    if (p.hurtT > 0) p.dashT = p.pound = 0;

    const slick = p.ground && p.ride < 0 && this.ice.some(([a, b]) => p.x > a && p.x < b);
    const want = p.want = p.hurtT > 0 || p.lock > 0 || p.pound ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0), top = p.web > 0 ? 3.4 : RUN;
    if (inp.dashPressed && p.dashC <= 0 && p.hurtT <= 0 && p.web <= 0 && (p.ground || p.coyote > 0 || p.air > 0)) {
      if (p.slide) p.dir = -p.slide; else if (want) p.dir = want;
      if (!p.ground) p.air--; p.dashT = DASH_TIME; p.dashC = DASH_COOL; p.pound = 0; p.slide = 0; p.jumping = false; p.lock = 0; this.emit('dash', p.x, p.y + 0.7, { dir: p.dir });
    }
    if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dir * DASH; if (p.dashT <= 0) p.vx = p.dir * RUN * 1.15; }
    else if (want) {
      if (!p.yo) p.dir = want;
      const turning = want * p.vx < 0 ? 1.7 : 1, over = Math.abs(p.vx) > top && want * p.vx > 0;
      if (over) p.vx = Math.sign(p.vx) * Math.max(top, Math.abs(p.vx) - (p.web > 0 ? 200 : 26) * dt); else p.vx = Math.max(-top, Math.min(top, p.vx + want * (slick ? 17 : p.ground ? ACCEL : AIR_ACCEL) * turning * dt));
    } else {
      const f = (slick ? 5 : p.ground ? FRICTION : p.lock > 0 ? 0 : 14) * dt;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    if (inp.jumpPressed) p.buffer = BUFFER;
    if (p.buffer > 0 && p.coyote > 0) {
      if (inp.down && p.onPlank) { p.drop = 0.2; p.ground = false; }
      else { p.vy = JUMP; p.jumping = true; if (p.dashT > 0) { p.dashT = 0; p.vx = p.dir * 13; } this.emit('jump', p.x, p.y); } // a jump out of a dash carries its speed
      p.buffer = 0; p.coyote = 0; p.ride = -1;
    } else if (p.buffer > 0 && p.wallT > 0 && !p.ground && !p.pound) { // kick off a wall; the same wall twice gives much less
      const s = p.wallS, again = p.lastWall === s; p.vy = again ? 11 : WALL_Y; p.vx = -s * WALL_X; p.dir = -s; p.jumping = true; p.lock = 0.13; p.lastWall = s; p.wallT = 0; p.buffer = 0; p.slide = 0; p.dashT = 0; p.air = 1; this.emit('walljump', p.x + s * p.w, p.y + 0.3, { dir: -s });
    }
    // Down in mid-air: a beat of hang, then straight down.
    if (inp.downPressed && !p.ground && p.coyote <= 0 && p.drop <= 0 && !p.pound && p.hurtT <= 0) { p.pound = 0.001; p.dashT = 0; p.slide = 0; p.jumping = false; p.vx = 0; this.emit('pound', p.x, p.y + 0.6); }
    if (p.vy > 0 && p.jumping && !inp.jump) p.vy -= (G_CUT - G_UP) * dt;
    const apex = p.hold && !p.ground && Math.abs(p.vy) < 1.8 ? 0.55 : 1; // floats a touch at the top of a held jump
    p.vy = Math.max(-MAX_FALL, p.vy - (p.vy > 0 ? G_UP : G_DOWN) * apex * dt);
    if (p.pound) { p.pound += dt; p.vx = 0; p.vy = p.pound < 0.14 ? 1.2 : -POUND; } else if (p.dashT > 0) p.vy = 0;
    if (p.slide) p.vy = Math.max(p.vy, -SLIDE);
    for (const w of this.winds) if (p.x > w.x0 && p.x < w.x1 && p.y > w.y0 && p.y < w.y1 && p.vy < w.up) { p.vy = Math.min(w.up, p.vy + 105 * dt); p.jumping = false; p.wind = 0.15; p.pound = 0; p.air = 1; p.lastWall = 0; }
    p.wind = Math.max(0, (p.wind || 0) - dt);
    if (p.vy <= 0) p.jumping = false;

    if (p.ride >= 0) { const m = this.platforms[p.ride]; p.x += m.dx; }
    if (p.vy > 0) this.corner(p, dt);
    const prevY = p.y, was = p.ground, fall = p.vy;
    this.move(p, dt); if (p.wall) p.dashT = 0;
    const last = p.ride; p.ride = -1;
    if (p.vy <= 0 && !p.ground && p.drop <= 0) this.platforms.forEach((m, i) => {
      const top = m.y, tol = last === i ? 0.3 : 0.06;
      if (Math.abs(p.x - m.x) < m.w / 2 + p.w - 0.05 && prevY >= top - m.dy - tol && p.y <= top + (last === i ? 0.1 : 0)) {
        p.y = top; p.vy = 0; p.ground = true; p.ride = i;
      }
    });
    if (p.pound && p.ground) this.quake(p);
    if (p.ground) { p.coyote = COYOTE; p.air = 1; p.lastWall = 0; if (!was && fall < -8 && fall > -POUND + 1) this.emit('land', p.x, p.y); }
    // Pressing into a wall while falling slows the slide.
    const s = p.wall, face = (y) => { const tx = Math.floor(p.x + s * (p.w + 0.1)); return tx >= 0 && tx < this.w && isSolid(this.tile(tx, Math.floor(y))); };
    p.slide = 0; if (s && !p.ground && !p.pound && want === s && face(p.y + 0.3) && face(p.y + 1.1)) { p.wallT = 0.12; p.wallS = s; if (p.vy < 0) p.slide = s; }
    if (p.ground && p.onPlank) for (let tx = Math.floor(p.x - p.w + 0.03); tx <= Math.floor(p.x + p.w - 0.03); tx++) {
      const ty = Math.round(p.y) - 1, k = tx + ',' + ty;
      if (this.tile(tx, ty) === T.CRUMBLE && !this.crumbs[k]) { this.crumbs[k] = { t: 0, x: tx, y: ty, gone: false }; this.emit('crack', tx + 0.5, ty + 1, { tx, ty }); }
    }
    if (p.bumpX >= 0) this.bump(p.bumpX, p.bumpY);

    if (this.arena?.active) p.x = Math.max(this.arena.x0 + p.w, Math.min(this.arena.x1 - p.w, p.x));
    if (inp.attackPressed || (inp.attack && !p.power)) p.throwT = 0.14; // held down, it keeps throwing
    else p.throwT = Math.max(0, (p.throwT || 0) - dt);

    if (p.throwT > 0 && !p.yo && p.cool <= 0 && !p.pound && p.dashT <= 0) { // out, out again, then a full circle
      if (p.slide) p.dir = -p.slide; p.throwT = 0; p.combo = p.comboT > 0 ? (p.combo + 1) % 3 : 0;
      p.yo = { t: 0, dir: p.dir, hit: [], n: p.combo, len: p.combo === 1 ? 0.34 : YOYO_TIME };
      this.emit(p.combo === SPIN ? 'spin' : 'throw', p.x, p.y + 0.8);
    }
    if (p.power && (inp.attackPressed || inp.attack) && p.gun <= 0 && p.hurtT <= 0) this.shoot(p);
    if (p.yo) this.stepYoyo(p, dt);
    if (p.y < -3) this.die();
  }

  shoot(p) {
    const W = WEAPON[p.power]; p.gun = W.rate; p.shotT = 0.18;
    for (const a of W.fan || [0]) this.shots.push({ id: this.nextId++, kind: p.power, own: true, x: p.x + p.dir * 0.6, y: p.y + 0.85, vx: p.dir * W.speed * Math.cos(a), vy: W.speed * Math.sin(a) + (W.lift || 0), g: W.g || 0, r: W.r, life: W.life, left: W.bounces || 0, hit: [] });
    this.emit('shoot', p.x + p.dir * 0.8, p.y + 0.85, { kind: p.power, dir: p.dir });
  }

  yoyoPos() {
    const { p } = this, k = p.yo.t / p.yo.len;
    if (p.yo.n === SPIN) { const a = k * Math.PI * 2.4, r = 2.15 * Math.min(1, k * 6, (1 - k) * 5); return { x: p.x + p.yo.dir * Math.cos(a) * r, y: p.y + 0.85 + Math.sin(a) * r }; }
    return { x: p.x + p.yo.dir * (0.4 + Math.sin(Math.PI * k) * YOYO_REACH), y: p.y + 0.85 };
  }

  stepYoyo(p, dt) {
    p.yo.t += dt;
    if (p.yo.t >= p.yo.len) { p.cool = p.yo.n === SPIN ? 0.16 : 0.05; p.comboT = p.yo.n === SPIN ? 0 : COMBO_GAP; p.yo = null; return; }
    const q = this.yoyoPos();
    if (p.yo.n === SPIN) {
      const R = 2.4, cy = p.y + 0.85, on = (x, y, w, h) => Math.hypot(Math.max(0, Math.abs(x - p.x) - w), Math.max(0, Math.abs(y - cy) - h)) < R;
      for (const e of this.enemies) if (!e.dead && !p.yo.hit.includes(e.id) && on(e.x, e.y + e.h / 2, e.w, e.h / 2)) { p.yo.hit.push(e.id); this.hitEnemy(e, 'spin', Math.sign(e.x - p.x) || 1); }
      for (const s of this.shots) if (s.soft && on(s.x, s.y, 0, 0)) { s.life = 0; this.emit('puff', s.x, s.y); }
      const bx = Math.floor(q.x), by = Math.floor(q.y); if (this.tile(bx, by) === T.BRICK) this.breakBrick(bx, by); return;
    }
    const x0 = Math.min(p.x, q.x - 0.3), x1 = Math.max(p.x, q.x + 0.3);
    for (const e of this.enemies) {
      if (e.dead || p.yo.hit.includes(e.id)) continue;
      if (e.x + e.w > x0 && e.x - e.w < x1 && e.y < q.y + 0.4 && e.y + e.h > q.y - 0.4) {
        p.yo.hit.push(e.id); this.hitEnemy(e, 'yoyo', p.yo.dir);
      }
    }
    for (const s of this.shots) if (s.soft && s.x > x0 && s.x < x1 && Math.abs(s.y - q.y) < 0.6) {
      s.life = 0; this.emit('puff', s.x, s.y);
    }
    const tx = Math.floor(q.x + p.yo.dir * 0.2), ty = Math.floor(q.y);
    if (this.tile(tx, ty) === T.BRICK) this.breakBrick(tx, ty);
  }

  // A head that only just clips a corner slips past it.
  corner(p, dt) {
    const ty = Math.floor(p.y + p.h + p.vy * dt), hit = (x) => isSolid(this.tile(Math.floor(x), ty)), l = p.x - p.w + 0.03, r = p.x + p.w - 0.03; if (hit(l) === hit(r)) return;
    const by = hit(l) ? Math.floor(l) + 1 - l : Math.floor(r) - r; if (Math.abs(by) < 0.26 && !isSolid(this.tile(Math.floor(p.x + by + Math.sign(by) * p.w), Math.floor(p.y + 0.5)))) p.x += by + Math.sign(by) * 0.01;
  }

  // Landing a ground pound: breaks what is underfoot and knocks the wind out of everything near.
  quake(p) {
    const ty = Math.round(p.y) - 1; let through = false;
    for (let tx = Math.floor(p.x - p.w + 0.03); tx <= Math.floor(p.x + p.w - 0.03); tx++) { const t = this.tile(tx, ty); if (t === T.BRICK) { this.breakBrick(tx, ty); through = true; } else if (t === T.CRUMBLE) { const c = this.crumbs[tx + ',' + ty]; if (c && !c.gone) c.t = 9; } }
    this.emit('quake', p.x, p.y); if (through) { p.ground = false; p.vy = -10; } p.pound = through ? 0.1 : 0; p.lock = through ? 0 : 0.1;
    for (const e of this.enemies) if (!e.dead && !ENEMY[e.type].boss && e.ground && !(e.frozen > 0) && Math.abs(e.x - p.x) < 2.6 && Math.abs(e.y - p.y) < 1) {
      if (e.type === 'shellback') { if (e.mode === 'walk') this.shell(e); } else if (e.type === 'skeleton') { if (e.mode !== 'bones') this.hitEnemy(e, 'stomp', 1); } else if (e.type !== 'thornbud') { e.mode = 'stun'; e.modeT = 0; e.vy = 6; e.vx = Math.sign(e.x - p.x) * 3; }
    }
  }
  shell(e) { e.mode = 'shell'; e.modeT = 0; e.vx = 0; e.h = 0.62 * e.k; this.emit('knock', e.x, e.y + 0.4); }
  kick(e, dir) { e.mode = 'slide'; e.modeT = 0; e.dir = dir; e.grace = 0.35; this.emit('kick', e.x, e.y + 0.3); }

  bump(x, y) {
    const t = this.tile(x, y);
    if (t === T.BRICK) this.breakBrick(x, y);
    else if (t === T.MYSTERY) {
      const c = this.contents[x + ',' + y] || 'coin';
      this.setTile(x, y, T.USED);
      this.emit('bump', x + 0.5, y + 0.5, { tx: x, ty: y, contents: c });
      if (c === 'coin') this.addCoin(x + 0.5, y + 1.4);
      else this.items.push({ id: this.nextId++, kind: c, x: x + 0.5, y: y + 0.6, toY: y + 1.05, t: 0 });
    } else this.emit('thud', x + 0.5, y);
    if (t === T.BRICK || t === T.MYSTERY) for (const e of this.enemies)
      if (!e.dead && !ENEMY[e.type].boss && Math.abs(e.x - x - 0.5) < 0.5 + e.w && Math.abs(e.y - y - 1) < 0.2) this.killEnemy(e, 1);
  }

  breakBrick(x, y) { this.setTile(x, y, T.AIR); this.emit('break', x + 0.5, y + 0.5, { tx: x, ty: y }); }

  addCoin(x, y) {
    this.coinCount++; this.emit('coin', x, y);
    if (this.coinCount % 50 === 0) { this.lives++; this.emit('life', x, y); }
  }

  hurt(fromX) {
    const p = this.p;
    if (p.inv > 0 || p.dashT > 0 || this.state !== 'play') return;
    p.inv = 1.6; p.hurtT = 0.22; p.vx = (p.x < fromX ? -1 : 1) * 6; p.vy = 9; p.jumping = false; p.ride = -1; p.pound = 0; p.slide = 0; this.chain = 0;
    this.emit('hurt', p.x, p.y + 0.8);
    if (p.power) { this.emit('lost', p.x, p.y + 1, { kind: p.power }); p.power = null; return; }
    if (--p.hearts <= 0) this.die();
  }

  die() {
    if (this.state !== 'play') return;
    this.p.hearts = 0; this.p.yo = null; this.p.vx = 0; this.p.vy = 15;
    this.state = 'dying'; this.stateT = 0; this.emit('die', this.p.x, this.p.y);
  }

  respawn() {
    if (this.lives <= 0) { this.state = 'over'; this.stateT = 0; this.emit('over', this.p.x, this.p.y); return; }
    this.lives--; this.p = this.makePlayer(); this.p.inv = 2; this.state = 'play'; this.shots = []; this.hazards = []; this.items = [];
    if (this.arena?.active) {
      this.arena.active = false;
      this.enemies = this.enemies.filter((e) => !ENEMY[e.type].boss && !e.summoned);
    }
    // Boxes ahead fill up again, so a second try is never a weaker one.
    for (const [k, c] of Object.entries(this.contents)) { const [x, y] = k.split(',').map(Number); if (c !== 'coin' && x > this.spawn.x - 1 && this.tile(x, y) === T.USED) { this.setTile(x, y, T.MYSTERY); this.emit('refill', x + 0.5, y + 0.5, { tx: x, ty: y }); } }
    this.emit('respawn', this.p.x, this.p.y);
  }

  // --- creatures ---------------------------------------------------------

  hitEnemy(e, how, dir) {
    if (e.dead || e.inv > 0) return;
    if (ENEMY[e.type].boss) return this.hitBoss(e, how, dir);
    e.pause = 0; e.seen = true;
    if (e.type === 'wraith' && e.mode === 'faded') return;
    if (e.frozen > 0) return this.shatter(e, dir);
    if (e.type === 'thornbud' && e.mode !== 'open' && how !== 'storm' && how !== 'spin' && how !== 'frost') { e.inv = 0.15; this.emit('clang', e.x - dir * 0.5, e.y + 0.7); return; }
    if (e.type === 'shellback' && how !== 'storm' && how !== 'frost') { e.inv = 0.12; if (e.mode === 'shell' || e.mode === 'stun') return this.kick(e, dir); this.shell(e); if (how !== 'stomp' && how !== 'pound') this.kick(e, dir); return; }
    if (how === 'frost') { e.frozen = 4; e.inv = 0.12; this.emit('freeze', e.x, e.y + e.h / 2); return; }
    if (e.type === 'skeleton' && how === 'stomp') {
      e.mode = 'bones'; e.modeT = 0; e.vx = 0; e.h = 0.4; this.streak(e); this.emit('bones', e.x, e.y + 0.4); return;
    }
    if (e.type === 'orc' && how !== 'stomp' && how !== 'storm' && how !== 'spin' && how !== 'pound' && e.mode !== 'stun' && dir === -e.dir) {
      this.emit('clang', e.x + e.dir * 0.6, e.y + 0.9); e.x += dir * 0.1; return;
    }
    if ((e.hp -= how === 'storm' || how === 'pound' ? 2 : 1) <= 0) this.killEnemy(e, dir);
    else { e.mode = 'stun'; e.modeT = 0; e.inv = 0.25; this.emit('hit', e.x, e.y + 1); }
  }

  // Beating creatures in quick succession pays in stars, and every fifth in a row brings a heart.
  streak(e) {
    this.chain++; this.chainT = CHAIN; this.bestChain = Math.max(this.bestChain, this.chain); if (this.chain < 2) return;
    this.emit('chain', e.x, e.y + e.h + 0.4, { n: this.chain }); for (let i = 0; i < Math.min(5, this.chain - 1); i++) this.addCoin(e.x, e.y + 1);
    if (this.chain % 5 === 0 && this.p.hearts < 3) { this.p.hearts++; this.emit('power', this.p.x, this.p.y + 0.4, { kind: 'heart' }); }
  }

  // Breaking a frozen creature freezes whatever stands beside it.
  shatter(e, dir) {
    this.emit('shatter', e.x, e.y + e.h / 2); this.killEnemy(e, dir);
    for (const o of this.enemies) if (!o.dead && !(o.frozen > 0) && !ENEMY[o.type].boss && Math.hypot(o.x - e.x, o.y - e.y) < 2.4) this.hitEnemy(o, 'frost', dir);
  }

  // True when a guardian shrugs the blow off.
  guards(e, how, dir) {
    if (e.type === 'yeti') return e.mode === 'roll';
    if (how === 'stomp' || how === 'storm' || how === 'pound') return false;
    if (e.type === 'warlord') return e.mode !== 'stun' && dir === -e.dir;
    return e.type === 'golem' && !e.open;
  }

  hitBoss(e, how, dir) {
    if (e.mode === 'enter' || e.mode === 'under') return;
    const max = ENEMY[e.type].hp, shot = how in WEAPON, was = e.hp, a = this.arena;
    if (this.guards(e, how, dir)) { e.inv = 0.12; this.emit('clang', e.x - dir * e.w, e.y + e.h * 0.5); return; }
    e.hp = Math.max(0, e.hp - (shot ? 1 : how === 'pound' ? 3 : 2)); e.inv = shot ? 0.45 : 0.95; e.hitT = 0.16; if (how === 'frost') e.chill = 1.3;
    this.emit('bosshit', e.x, e.y + e.h * 0.65, { light: shot });
    if (e.hp <= 0) return this.killEnemy(e, dir);
    if (was > max / 2 && e.hp <= max / 2) {
      this.emit('roar', e.x, e.y);
      if (e.type === 'dragon') for (const s of [-1, 1]) this.summon('bat', a.mid + s * 3, 6);
      if (e.type === 'king') for (const s of [-1, 1]) this.summon('wraith', a.mid + s * 7, 3);
    }
    if (e.type === 'warlord' && e.mode === 'stun' && !shot) this.go(e, 'walk');
    if (e.type === 'king' && (e.stagger = (e.stagger || 0) + (shot ? 1 : 2)) >= 2) { e.stagger = 0; e.inv = 1.8; this.go(e, 'bones'); e.vx = 0; e.moved = false; this.emit('bones', e.x, e.y + 0.6); }
  }
  go(e, m) { e.mode = m; e.modeT = 0; e.fired = 0; }

  summon(type, x, up) {
    const b = this.makeEnemy(type, x, this.arena.floor + up, this.nextId++);
    b.summoned = true; this.enemies.push(b);
  }

  killEnemy(e, dir) {
    e.dead = true; e.deadT = 0; e.vy = 9; e.vx = dir * 4; this.kills++; this.streak(e);
    if (e.elite) this.items.push({ id: this.nextId++, kind: e.elite, x: e.x, y: e.y + 0.4, toY: e.y + 0.7, t: 0 });
    if (e.elite && e.type === 'slime') for (const s of [-1, 1]) { const q = this.makeEnemy('slime', e.x + s * 0.4, e.y + 0.2, this.nextId++, null, 0.7); q.vy = 8; q.dir = s; q.inv = 0.4; q.seen = true; this.enemies.push(q); this.emit('hop', q.x, q.y); }
    this.emit('kill', e.x, e.y + e.h / 2, { kind: e.type });
    if (ENEMY[e.type].boss) {
      this.shots = []; this.hazards = []; e.vx = 0; this.goal.open = true; this.emit('bossdead', e.x, e.y + 1.5);
      for (const o of this.enemies) if (o.summoned && !o.dead) this.killEnemy(o, 1);
    }
  }

  stepEnemy(e, dt) {
    if (e.dead) {
      e.deadT += dt; e.vy -= (ENEMY[e.type].boss ? 10 : 34) * dt; e.x += e.vx * dt; e.y += e.vy * dt;
      if (ENEMY[e.type].boss) e.y = Math.max(e.y, this.arena.floor);
      return;
    }
    const p = this.p, d = ENEMY[e.type], dx = p.x - e.x;
    e.inv = Math.max(0, e.inv - dt);
    if (d.boss) { e.hitT = Math.max(0, (e.hitT || 0) - dt); e.chill = Math.max(0, (e.chill || 0) - dt); return BOSS[e.type].call(this, e, e.chill > 0 ? dt * 0.55 : dt); }
    if (e.frozen > 0) { // a block of ice: harmless, waiting for a tap
      e.frozen -= dt; e.vx = 0; if (!d.flies) { e.vy = Math.max(-MAX_FALL, e.vy - G_DOWN * dt); this.move(e, dt); if (e.y < -3) { e.dead = true; e.deadT = 9; } }
      return;
    }
    think(this, e, dt);
  }

  angry(e) { return e.hp <= ENEMY[e.type].hp / 2; }

  stepDragon(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p;
    e.modeT += dt; e.t += dt;
    const side = (s) => (s > 0 ? a.x1 - 2.6 : a.x0 + 2.6);
    const go = (m) => { e.mode = m; e.modeT = 0; e.fired = 0; };
    if (e.mode === 'enter') {
      const k = Math.min(1, e.modeT / 1.8);
      e.y = a.floor + 9 * (1 - k) ** 2; if (k >= 1) { go('perch'); this.emit('roar', e.x, e.y); }
    } else if (e.mode === 'perch') {
      e.y = a.floor; e.dir = -e.side;
      const n = angry ? 4 : 3, gap = angry ? 0.85 : 1.1;
      if (e.fired < n && e.modeT > 1 + e.fired * gap) {
        const high = e.fired % 3 === 1; e.fired++;
        this.shots.push({ id: this.nextId++, kind: 'fire', x: e.x + e.dir * 2, y: a.floor + (high ? 2.35 : 0.5), vx: e.dir * (angry ? 9 : 7.5), vy: 0, r: 0.34, life: 5, soft: true });
        this.emit('fire', e.x + e.dir * 2, a.floor + 1);
      }
      if (e.modeT > 1.6 + n * gap) go('crouch');
    } else if (e.mode === 'crouch') {
      if (e.modeT > 0.6) { go('fly'); this.emit('flap', e.x, e.y); }
    } else if (e.mode === 'fly') {
      const dur = angry ? 2 : 2.5, k = Math.min(1, e.modeT / dur), s = k * k * (3 - 2 * k);
      e.x = side(e.side) + (side(-e.side) - side(e.side)) * s;
      e.y = a.floor + Math.sin(k * Math.PI) ** 0.6 * 6.2;
      e.dir = -e.side;
      if (k > 0.18 && k < 0.8 && e.modeT > 0.45 + e.fired * (angry ? 0.33 : 0.5)) {
        e.fired++;
        this.shots.push({ id: this.nextId++, kind: 'fire', x: e.x, y: e.y, vx: (this.rnd() - 0.5) * 3, vy: -5, g: 6, r: 0.34, life: 4, soft: true });
        this.emit('fire', e.x, e.y);
      }
      if (k >= 1) { e.side *= -1; go('perch'); this.emit('slam', e.x, e.y); }
    }
    void p;
  }

  wave(x, dir, speed, up = 0.45) { this.shots.push({ id: this.nextId++, kind: 'wave', x, y: this.arena.floor + up, vx: dir * speed, vy: 0, r: 0.42, life: 4 }); }

  // Grumgar: charges until he meets the arena wall and dazes himself, or leaps and shakes the floor.
  stepWarlord(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + e.w + 0.2, hi = a.x1 - e.w - 0.2;
    e.modeT += dt; e.t += dt; e.ground = e.mode !== 'leap' && e.mode !== 'enter'; e.vx = 0;
    const go = (m) => { e.mode = m; e.modeT = 0; };
    if (e.mode === 'enter') {
      const k = Math.min(1, e.modeT / 0.9); e.y = a.floor + 10 * (1 - k * k); e.dir = -1;
      if (k >= 1) { go('walk'); this.emit('slam', e.x, e.y); this.emit('roar', e.x, e.y); }
      return;
    }
    if (e.mode === 'walk') {
      e.dir = Math.sign(dx) || 1; e.vx = e.dir * (angry ? 3 : 2.2);
      if (e.modeT > (angry ? 0.8 : 1.2)) { e.turn = (e.turn || 0) + 1; go(e.turn % 2 ? 'windup' : 'crouch'); }
    } else if (e.mode === 'windup') { e.dir = Math.sign(dx) || e.dir; if (e.modeT > (angry ? 0.5 : 0.7)) go('charge'); }
    else if (e.mode === 'charge') { e.vx = e.dir * (angry ? 11 : 9.5); if ((e.dir > 0 ? e.x >= hi : e.x <= lo) && e.modeT > 0.1) { go('stun'); e.vx = 0; this.emit('slam', e.x + e.dir, e.y); } }
    else if (e.mode === 'stun') { if (e.modeT > (angry ? 1.5 : 2)) go('walk'); }
    else if (e.mode === 'crouch') { e.dir = Math.sign(dx) || e.dir; if (e.modeT > 0.5) { go('leap'); e.fromX = e.x; e.toX = Math.max(lo, Math.min(hi, p.x)); this.emit('flap', e.x, e.y); } }
    else if (e.mode === 'leap') {
      const k = Math.min(1, e.modeT / 0.95); e.x = e.fromX + (e.toX - e.fromX) * k; e.y = a.floor + Math.sin(k * Math.PI) * 4.6;
      if (k >= 1) { e.y = a.floor; go('rest'); this.emit('slam', e.x, e.y); for (const s of [-1, 1]) this.wave(e.x + s * 1.2, s, angry ? 8.5 : 7); }
    } else if (e.modeT > (angry ? 0.5 : 0.9)) go('walk');
    e.x = Math.max(lo, Math.min(hi, e.x + e.vx * dt));
  }

  // The Hollow King: sword waves and a dash; every hit scatters him and he gathers himself across the hall.
  stepKing(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + 1.5, hi = a.x1 - 1.5;
    e.modeT += dt; e.t += dt; e.vx = 0; e.y = a.floor; e.ground = true;
    const go = (m) => { e.mode = m; e.modeT = 0; e.fired = 0; };
    if (e.mode === 'enter') { e.dir = -1; e.inv = 0.4; if (e.modeT > 1.5) { go('walk'); this.emit('roar', e.x, e.y); } return; }
    if (e.mode === 'bones') {
      if (!e.moved && e.modeT > 0.8) { e.moved = true; e.x = p.x < a.mid ? hi - 1.5 : lo + 1.5; this.emit('puff', e.x, e.y + 0.6); }
      if (e.modeT > 1.7) { e.dir = Math.sign(p.x - e.x) || 1; go('walk'); }
      return;
    }
    if (e.mode === 'walk') {
      e.dir = Math.sign(dx) || 1; if (Math.abs(dx) > 1.5) e.vx = e.dir * (angry ? 2.8 : 2);
      if (e.modeT > (angry ? 0.7 : 1.1)) { e.turn = (e.turn || 0) + 1; go(e.turn % 3 === 2 ? 'windup' : 'slash'); }
    } else if (e.mode === 'slash') {
      const n = angry ? 3 : 2, gap = angry ? 0.75 : 0.95; e.dir = Math.sign(dx) || e.dir;
      if (e.fired < n && e.modeT > 0.55 + e.fired * gap) { this.wave(e.x + e.dir * 1.2, e.dir, angry ? 10 : 8.5, e.fired % 3 === 1 ? 2.4 : 0.45); e.fired++; this.emit('swing', e.x, e.y + 1); }
      if (e.modeT > 0.7 + n * gap) go('walk');
    } else if (e.mode === 'windup') { e.dir = Math.sign(dx) || e.dir; if (e.modeT > 0.5) { go('dash'); this.emit('swing', e.x, e.y + 1); } }
    else if (e.mode === 'dash') { e.vx = e.dir * (angry ? 13 : 11); if (e.modeT > 0.75) go('rest'); }
    else if (e.modeT > 0.8) go('walk');
    e.x = Math.max(lo, Math.min(hi, e.x + e.vx * dt));
  }

  // --- the chapter guardians ----------------------------------------------
  // Each one shows a wind-up, commits, then leaves an opening. `angry` is the second half.

  lob(e, kind, x, y, tx, time, o = {}) { // throws something so that it lands on tx
    const g = o.g || 18; this.shots.push({ id: this.nextId++, kind, x, y, vx: Math.max(-13, Math.min(13, (tx - x) / time)), vy: g * time / 2 - (y - this.arena.floor - 0.4) / time, g, r: o.r || 0.36, life: 4, soft: o.soft ?? true }); this.emit('lob', x, y, { kind });
  }
  erupt(kind, x, warn, o = {}) { const a = this.arena; if (x > a.x0 + 0.4 && x < a.x1 - 0.4) this.hazards.push({ id: this.nextId++, kind, x, y: a.floor, t: 0, warn, hold: o.hold || 0.7, w: o.w || 0.42, h: o.h || 2.3 }); }
  hang(kind, x, y, wait) { const a = this.arena; if (x > a.x0 + 0.4 && x < a.x1 - 0.4) this.shots.push({ id: this.nextId++, kind, x, y, vx: 0, vy: 0, g: 26, wait, r: 0.34, life: 4, soft: true }); }
  dropIn(e, dt, time = 0.9) { const k = Math.min(1, e.modeT / time); e.y = this.arena.floor + 11 * (1 - k * k); e.dir = -1; if (k >= 1) { this.go(e, 'walk'); this.emit('slam', e.x, e.y); this.emit('roar', e.x, e.y); } }

  // Gnarlroot: slow and heavy. Roots break the ground where Malik stood, acorns rain in between.
  stepTreant(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x; e.modeT += dt; e.t += dt; e.vx = 0; e.ground = true;
    if (e.mode === 'enter') { const k = Math.min(1, e.modeT / 1.6); e.x = a.x1 - 5; e.y = a.floor - 3.6 * (1 - k) ** 2; e.dir = -1; if (k >= 1) { this.go(e, 'walk'); this.emit('roar', e.x, e.y); } return; }
    e.y = a.floor;
    if (e.mode === 'walk') { e.dir = Math.sign(dx) || 1; if (Math.abs(dx) > 1.6) e.vx = e.dir * (angry ? 1.9 : 1.4); if (e.modeT > (angry ? 1 : 1.6)) { e.turn = (e.turn || 0) + 1; this.go(e, e.turn % 2 ? 'slam' : 'toss'); } }
    else if (e.mode === 'slam') {
      if (e.modeT < 0.6) e.dir = Math.sign(dx) || e.dir;
      if (!e.fired && e.modeT > 0.8) { e.fired = 1; this.emit('slam', e.x + e.dir * 1.4, e.y); const n = angry ? 2 : 1; for (let i = -n; i <= n; i++) this.erupt('root', p.x + i * 2.7, 0.75 + Math.abs(i) * 0.16); }
      if (e.modeT > 2.3) this.go(e, 'walk');
    } else { // toss
      const n = angry ? 5 : 3, gap = angry ? 0.32 : 0.42; e.dir = Math.sign(dx) || e.dir;
      if (e.fired < n && e.modeT > 0.6 + e.fired * gap) { this.lob(e, 'acorn', e.x + e.dir * 0.8, e.y + 3, p.x + (e.fired - (n - 1) / 2) * 1.9, 1.05); e.fired++; }
      if (e.modeT > 1.5 + n * gap) this.go(e, 'walk');
    }
    e.x = Math.max(a.x0 + 1.4, Math.min(a.x1 - 1.4, e.x + e.vx * dt));
  }

  // Bogbelly: long hops, a tongue you jump over, and bubbles you pop.
  stepToad(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + 1.6, hi = a.x1 - 1.6; e.modeT += dt; e.t += dt; e.tongue = 0; e.ground = e.mode !== 'hop' && e.mode !== 'enter';
    if (e.mode === 'enter') return this.dropIn(e, dt);
    if (e.mode === 'walk') {
      e.dir = Math.sign(dx) || 1;
      if (e.modeT > (angry ? 0.65 : 1)) { e.turn = (e.turn || 0) + 1; const m = ['squat', 'lick', 'squat', 'puff'][e.turn % 4]; this.go(e, m === 'lick' && Math.abs(dx) > 9 ? 'puff' : m); }
    } else if (e.mode === 'squat') { if (e.modeT > 0.45) { this.go(e, 'hop'); e.fromX = e.x; e.toX = Math.max(lo, Math.min(hi, p.x)); e.dir = Math.sign(e.toX - e.x) || e.dir; this.emit('croak', e.x, e.y); } }
    else if (e.mode === 'hop') {
      const k = Math.min(1, e.modeT / 0.95); e.x = e.fromX + (e.toX - e.fromX) * k; e.y = a.floor + Math.sin(k * Math.PI) * 4.8;
      if (k >= 1) { e.y = a.floor; this.go(e, 'rest'); this.emit('slam', e.x, e.y); if (angry) for (const s of [-1, 1]) this.wave(e.x + s * 1.5, s, 7); }
    } else if (e.mode === 'lick') { // opens wide, then snaps
      if (e.modeT < 0.6) e.dir = Math.sign(dx) || e.dir;
      const q = e.modeT - 0.7; if (q > 0) { if (!e.fired) { e.fired = 1; this.emit('lick', e.x + e.dir * 2, e.y + 0.9); } e.tongue = 8 * Math.max(0, Math.min(1, q / 0.14, (0.75 - q) / 0.25)); }
      if (e.tongue > 0.5 && this.state === 'play') { const m = (p.x - e.x) * e.dir; if (m > 0 && m < 1 + e.tongue + p.w && p.y < e.y + 1.15 && p.y + p.h > e.y + 0.6) this.hurt(e.x); }
      if (e.modeT > 1.75) this.go(e, 'walk');
    } else if (e.mode === 'puff') {
      const n = angry ? 5 : 3; e.dir = Math.sign(dx) || e.dir;
      if (e.fired < n && e.modeT > 0.6 + e.fired * 0.34) { const i = e.fired++; this.shots.push({ id: this.nextId++, kind: 'bubble', x: e.x + e.dir * 1.5, y: e.y + 1.4, vx: e.dir * (3 + i * 0.7), vy: 2.2 - i * 0.5, r: 0.46, life: 5, soft: true, t: i }); this.emit('blub', e.x + e.dir * 1.5, e.y + 1.4); }
      if (e.modeT > 1.3 + n * 0.34) this.go(e, 'walk');
    } else if (e.modeT > (angry ? 0.45 : 0.8)) this.go(e, 'walk');
  }

  // Silkfang: follows overhead on a thread, drops, scuttles, climbs back up.
  stepSpider(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + 1.5, hi = a.x1 - 1.5, top = a.floor + 6.4; e.modeT += dt; e.t += dt; e.vx = 0;
    if (e.mode === 'enter') { const k = Math.min(1, e.modeT / 1.5); e.x = a.mid + 6; e.y = top + 7 * (1 - k) ** 2; if (k >= 1) { this.go(e, 'hang'); this.emit('hiss', e.x, e.y); } return; }
    if (e.mode === 'hang') {
      const sp = angry ? 7.5 : 5.5; e.x += Math.max(-sp, Math.min(sp, dx * 4)) * dt; e.y = top + Math.sin(e.t * 2.2) * 0.25;
      if (e.modeT > (angry ? 1.1 : 1.6)) { this.go(e, 'shake'); this.emit('hiss', e.x, e.y); }
    } else if (e.mode === 'shake') { if (e.modeT > 0.42) { this.go(e, 'drop'); e.vy = 0; } }
    else if (e.mode === 'drop') { e.vy -= 60 * dt; e.y += e.vy * dt; if (e.y <= a.floor) { e.y = a.floor; e.turn = (e.turn || 0) + 1; this.go(e, 'rest'); this.emit('slam', e.x, e.y); if (angry) for (const s of [-1, 1]) this.wave(e.x + s * 1.5, s, 7); } }
    else if (e.mode === 'rest') { e.dir = Math.sign(dx) || 1; if (e.modeT > (angry ? 0.7 : 1)) this.go(e, e.turn % 2 ? 'spit' : 'scuttle'); }
    else if (e.mode === 'spit') {
      const n = angry ? 4 : 3; e.dir = Math.sign(dx) || e.dir;
      if (e.fired < n && e.modeT > 0.4 + e.fired * 0.42) { const y = e.y + 1, d = Math.hypot(dx, p.y + 0.8 - y) || 1; e.fired++; this.shots.push({ id: this.nextId++, kind: 'web', x: e.x + e.dir * 1.3, y, vx: dx / d * 9, vy: (p.y + 0.8 - y) / d * 9, r: 0.42, life: 2.4, soft: true }); this.emit('spit', e.x + e.dir * 1.3, y); }
      if (e.modeT > 0.9 + n * 0.42) this.go(e, 'scuttle');
    } else if (e.mode === 'scuttle') {
      if (e.modeT < 0.35) e.dir = Math.sign(dx) || e.dir; else e.vx = e.dir * (angry ? 9.5 : 7.5);
      if (e.modeT > 1.7 || (e.modeT > 0.4 && (e.x <= lo + 0.05 || e.x >= hi - 0.05))) this.go(e, 'tired');
    } else if (e.mode === 'tired') { if (e.modeT > (angry ? 0.8 : 1.3)) this.go(e, 'climb'); }
    else { const k = Math.min(1, e.modeT / 0.8); e.y = a.floor + (top - a.floor) * k * k * (3 - 2 * k); if (k >= 1) this.go(e, 'hang'); }
    e.x = Math.max(lo, Math.min(hi, e.x + e.vx * dt));
  }

  // Galecrest: dives through Malik's spot, rains feathers, then lands and beats up a gale.
  stepGriffin(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, side = (s) => (s > 0 ? a.x1 - 2.4 : a.x0 + 2.4), up = a.floor + 5.6; e.modeT += dt; e.t += dt; e.vx = 0; e.gust = 0;
    const bob = Math.sin(e.t * 2.6) * 0.25;
    if (e.mode === 'enter') { const k = Math.min(1, e.modeT / 1.6); e.dir = -1; e.x = side(1) + 5 * (1 - k); e.y = up + 7 * (1 - k) ** 2; if (k >= 1) { this.go(e, 'hover'); this.emit('screech', e.x, e.y); } return; }
    if (e.mode === 'hover') { e.dir = -e.side; e.y += (up + bob - e.y) * (1 - Math.exp(-dt * 5)); e.x += (side(e.side) - e.x) * (1 - Math.exp(-dt * 5)); if (e.modeT > (angry ? 0.7 : 1)) { e.turn = (e.turn || 0) + 1; this.go(e, ['aim', 'aim', 'land', 'quills'][(e.turn - 1) % 4]); if (e.mode === 'aim') this.emit('screech', e.x, e.y); } }
    else if (e.mode === 'aim') { e.dir = -e.side; e.y += (up + 0.7 - e.y) * (1 - Math.exp(-dt * 6)); if (e.modeT > (angry ? 0.45 : 0.65)) { this.go(e, 'dive'); e.fromY = e.y; e.fromX = e.x; e.low = Math.max(a.x0 + 7, Math.min(a.x1 - 7, p.x)); } }
    else if (e.mode === 'dive') { // one long curve that bottoms out where Malik was
      const k = Math.min(1, e.modeT / (angry ? 1.25 : 1.5)), to = side(-e.side), x = e.fromX + (to - e.fromX) * k, half = x < e.low === e.fromX < e.low ? Math.abs(e.low - e.fromX) : Math.abs(to - e.low), q = Math.min(1, Math.abs(x - e.low) / half);
      e.x = x; e.y = a.floor + 0.25 + (e.fromY - a.floor - 0.25) * q ** 1.7; if (k >= 1) { e.side *= -1; this.go(e, 'hover'); }
    } else if (e.mode === 'land') { const k = Math.min(1, e.modeT / 0.8); e.dir = -e.side; e.y = a.floor + (up - a.floor) * (1 - k * k * (3 - 2 * k)); if (k >= 1) { this.go(e, 'gust'); this.emit('screech', e.x, e.y); } }
    else if (e.mode === 'gust') {
      e.y = a.floor; e.dir = -e.side; const on = e.modeT > 0.5 && e.modeT < 2.5; e.gust = on ? e.dir : 0; if (on && this.state === 'play') p.x += e.dir * (angry ? 5 : 4) * dt;
      const n = angry ? 4 : 3; if (e.fired < n && e.modeT > 0.8 + e.fired * 0.5) { this.shots.push({ id: this.nextId++, kind: 'feather', x: e.x + e.dir * 1.6, y: a.floor + (e.fired % 2 ? 2.3 : 0.5), vx: e.dir * 11, vy: 0, r: 0.3, life: 4, soft: true }); e.fired++; this.emit('flap', e.x, e.y); }
      if (e.modeT > 3.7) this.go(e, 'hover');
    } else { // quills: a fan aimed at Malik
      const n = angry ? 7 : 5; e.dir = -e.side; e.y += (up + bob - e.y) * (1 - Math.exp(-dt * 5));
      if (e.fired < (angry ? 2 : 1) && e.modeT > 0.7 + e.fired * 0.8) { e.fired++; const y = e.y + 0.8, b = Math.atan2(p.y + 0.8 - y, p.x - e.x); for (let i = 0; i < n; i++) { const c = b + (i - (n - 1) / 2) * 0.2; this.shots.push({ id: this.nextId++, kind: 'feather', x: e.x, y, vx: Math.cos(c) * 9.5, vy: Math.sin(c) * 9.5, r: 0.28, life: 4, soft: true }); } this.emit('flap', e.x, e.y); }
      if (e.modeT > (angry ? 2.1 : 1.5)) this.go(e, 'hover');
    }
  }

  // Rimefur: snowballs, a roll that bounces off the walls, and icicles shaken loose from above.
  stepYeti(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + 1.4, hi = a.x1 - 1.4; e.modeT += dt; e.t += dt; e.vx = 0; e.ground = e.mode !== 'enter'; e.h = e.mode === 'roll' ? 2 : 2.8;
    if (e.mode === 'enter') return this.dropIn(e, dt);
    if (e.mode === 'walk') { e.dir = Math.sign(dx) || 1; if (Math.abs(dx) > 1.5) e.vx = e.dir * (angry ? 3 : 2.2); if (e.modeT > (angry ? 0.7 : 1.1)) { e.turn = (e.turn || 0) + 1; this.go(e, ['throw', 'curl', 'pound'][(e.turn - 1) % 3]); } }
    else if (e.mode === 'throw') {
      const n = angry ? 4 : 2, gap = 0.62; e.dir = Math.sign(dx) || e.dir;
      if (e.fired < n && e.modeT > 0.5 + e.fired * gap) { e.fired++; this.lob(e, 'snow', e.x + e.dir * 0.8, e.y + 2.7, p.x + p.vx * 0.35, 0.95, { r: 0.5 }); }
      if (e.modeT > 0.8 + n * gap) this.go(e, 'walk');
    } else if (e.mode === 'curl') { e.dir = Math.sign(dx) || e.dir; if (e.modeT > (angry ? 0.5 : 0.7)) { this.go(e, 'roll'); this.emit('roll', e.x, e.y); } }
    else if (e.mode === 'roll') { e.vx = e.dir * (angry ? 12 : 10); if (e.dir > 0 ? e.x >= hi - 0.01 : e.x <= lo + 0.01) { e.fired++; this.emit('slam', e.x + e.dir, e.y); if (e.fired > (angry ? 2 : 1)) { this.go(e, 'stun'); e.vx = 0; } else { e.dir *= -1; e.vx *= -1; } } }
    else if (e.mode === 'stun') { if (e.modeT > (angry ? 1.6 : 2.1)) this.go(e, 'walk'); }
    else { if (!e.fired && e.modeT > 0.7) { e.fired = 1; this.emit('slam', e.x, e.y); const n = angry ? 3 : 2; for (let i = -n; i <= n; i++) this.hang('icicle', p.x + i * 2.6, a.floor + 9.2, 0.55 + Math.abs(i) * 0.14); } if (e.modeT > 2) this.go(e, 'walk'); }
    e.x = Math.max(lo, Math.min(hi, e.x + e.vx * dt));
  }

  // Kharu: sealed stone until the fists leave the body; then the core lies open.
  stepGolem(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, dx = p.x - e.x, lo = a.x0 + 1.5, hi = a.x1 - 1.5; e.modeT += dt; e.t += dt; e.vx = 0; e.ground = e.mode !== 'enter'; e.open = false;
    const home = (i) => [e.x + e.dir * (i ? -0.3 : 0.5) + (i ? -1 : 1) * 1.25, e.y + 1.15 + Math.sin(e.t * 2 + i * 2) * 0.1]; e.fists ||= [0, 1].map((i) => { const [x, y] = home(i); return { x, y, hot: false }; });
    const to = (i, x, y, k) => { const f = e.fists[i], q = 1 - Math.exp(-dt * k); f.x += (x - f.x) * q; f.y += (y - f.y) * q; f.hot = false; };
    if (e.mode === 'enter') { this.dropIn(e, dt, 1); for (const i of [0, 1]) { const [x, y] = home(i); e.fists[i] = { x, y, hot: false }; } return; }
    if (e.mode === 'walk') { e.dir = Math.sign(dx) || 1; if (Math.abs(dx) > 2.5) e.vx = e.dir * (angry ? 2.1 : 1.5); for (const i of [0, 1]) to(i, ...home(i), 9); if (e.modeT > (angry ? 0.9 : 1.4)) { e.turn = (e.turn || 0) + 1; this.go(e, e.turn % 2 ? 'windup' : 'lift'); } }
    else if (e.mode === 'windup') { if (e.modeT < 0.45) e.dir = Math.sign(dx) || e.dir; for (const i of [0, 1]) to(i, e.x - e.dir * (1.1 + i * 0.4), e.y + (i ? 2.35 : 0.7), 10); if (e.modeT > 0.75) { this.go(e, 'punch'); e.ox = e.x; } }
    else if (e.mode === 'punch') { // one low, one high, out and back
      e.open = true; const reach = 13, one = angry ? 1.35 : 1.7;
      for (const i of [0, 1]) { const q = (e.modeT - i * 0.6) / one; if (q > 0 && q < 1) { if (e.fired === i) { e.fired++; this.emit('punch', e.x, e.y + 1); } const f = e.fists[i]; f.x = e.x + e.dir * (-1.1 + reach * Math.sin(q * Math.PI)); f.y = a.floor + (i ? 2.35 : 0.7); f.hot = true; } else to(i, ...home(i), 8); }
      if (e.modeT > one + 1.5) this.go(e, 'walk');
    } else if (e.mode === 'lift') { e.open = true; const x = Math.max(lo, Math.min(hi, p.x)); for (const i of [0, 1]) to(i, x + (i ? 1 : -1) * 0.95, a.floor + 6.2, 7); if (e.modeT > (angry ? 0.95 : 1.25)) { this.go(e, 'crush'); this.emit('punch', x, a.floor + 6); } }
    else if (e.mode === 'crush') {
      e.open = true; const down = e.fists.every((f) => f.y <= a.floor + 0.7); if (!e.fired) { for (const f of e.fists) { f.hot = e.modeT > 0.16; if (f.hot) f.y = Math.max(a.floor + 0.68, f.y - 26 * dt); } if (down) { e.fired = 1; e.modeT = 1; const m = (e.fists[0].x + e.fists[1].x) / 2; this.emit('slam', m, a.floor); for (const s of [-1, 1]) this.wave(m + s * 1.8, s, angry ? 9 : 7.5); } }
      else for (const f of e.fists) f.hot = false; if (e.modeT > 2.2) this.go(e, 'walk');
    }
    if (this.state === 'play') for (const f of e.fists) if (f.hot && Math.abs(p.x - f.x) < 0.6 + p.w && p.y < f.y + 0.6 && p.y + p.h > f.y - 0.6) this.hurt(f.x);
    e.x = Math.max(lo, Math.min(hi, e.x + e.vx * dt));
  }

  // Cindermaw: bursts out of the floor, arcs over and dives; every few leaps it rears up to spit.
  // Body link i sits a little behind the head on the same path.
  wyrmAt(e, i) {
    const a = this.arena, k = e.modeT - i * 0.085;
    if (e.mode === 'leap') { const q = Math.max(-0.2, k / e.dur); return { x: e.fromX + (e.toX - e.fromX) * q, y: a.floor - 0.9 + (q > 0 && q < 1 ? Math.sin(q * Math.PI) * 6.6 : -1.6) }; }
    if (e.mode === 'rear') { const u = Math.min(1, e.modeT / 0.5) * Math.min(1, Math.max(0, (e.rearT - e.modeT) / 0.4)); return { x: e.fromX - e.dir * Math.sin(i * 0.55) * 0.9 + Math.sin(e.t * 2.4 - i * 0.5) * 0.18, y: a.floor - 1.8 + u * 3.7 - i * 0.52 }; }
    return { x: e.x, y: a.floor - 3 };
  }
  stepWyrm(e, dt) {
    const a = this.arena, angry = this.angry(e), p = this.p, clampX = (x) => Math.max(a.x0 + 1.8, Math.min(a.x1 - 1.8, x)); e.modeT += dt; e.t += dt; e.vx = 0;
    const dig = (x) => { this.go(e, 'under'); e.x = clampX(x); e.y = a.floor - 3; this.erupt('crack', e.x, angry ? 0.7 : 0.95, { hold: 0.35, w: 0.7, h: 1.4 }); this.emit('rumble', e.x, a.floor); };
    if (e.mode === 'enter') { e.y = a.floor - 3; if (e.modeT > 0.6) dig(a.mid + 5); return; }
    if (e.mode === 'under') {
      if (e.modeT > (angry ? 0.7 : 0.95)) { e.turn = (e.turn || 0) + 1; const rear = e.turn % (angry ? 4 : 3) === 0; e.fromX = e.x; e.dir = Math.sign(p.x - e.x) || 1; this.emit('burst', e.x, a.floor); if (rear) { this.go(e, 'rear'); e.rearT = angry ? 3.6 : 3.4; this.emit('roar', e.x, a.floor); } else { this.go(e, 'leap'); e.dur = angry ? 1.35 : 1.6; e.toX = clampX(e.x + e.dir * Math.max(7, Math.min(12, Math.abs(p.x - e.x) + 3))); if (Math.abs(e.toX - e.x) < 5) { e.dir *= -1; e.toX = clampX(e.x + e.dir * 9); } } }
    } else if (e.mode === 'leap') {
      if (!e.fired && e.modeT > e.dur * 0.92) { e.fired = 1; this.emit('burst', e.toX, a.floor); }
      if (e.modeT > e.dur + 0.75) return dig(p.x + (p.x > a.mid ? -1 : 1) * (e.turn % 2 ? 4 : 0));
    } else {
      e.dir = Math.sign(p.x - e.fromX) || e.dir; const n = angry ? 5 : 3;
      if (e.fired < n && e.modeT > 0.8 + e.fired * 0.45) { this.lob(e, 'fire', e.x + e.dir * 0.9, e.y + 0.7, p.x + (e.fired % 3 - 1) * 1.6, 1); e.fired++; }
      if (e.modeT > e.rearT) return dig(p.x);
    }
    const h = this.wyrmAt(e, 0); e.x = h.x; e.y = h.y;
    if (this.state === 'play' && e.inv < 0.3) for (let i = 1; i < 9; i++) { const q = this.wyrmAt(e, i); if (q.y > a.floor - 0.6 && Math.abs(p.x - q.x) < 0.45 + p.w && p.y < q.y + 1 && p.y + p.h > q.y + 0.1) { this.hurt(q.x); break; } }
  }

  // Ground that breaks open: `warn` seconds of notice, then `hold` seconds of danger.
  stepHazards(dt) {
    const p = this.p;
    for (const h of this.hazards) {
      const was = h.t; h.t += dt; if (was < h.warn && h.t >= h.warn) this.emit('erupt', h.x, h.y, { kind: h.kind });
      if (this.state === 'play' && h.t > h.warn && h.t < h.warn + h.hold && Math.abs(p.x - h.x) < h.w + p.w - 0.1 && p.y < h.y + h.h - 0.25) this.hurt(h.x);
    }
    this.hazards = this.hazards.filter((h) => h.t < h.warn + h.hold + 0.4);
  }

  stepShots(dt) {
    const p = this.p;
    for (const s of this.shots) {
      s.life -= dt; if (s.wait > 0) { s.wait -= dt; continue; }
      if (s.g) s.vy -= s.g * dt;
      if (s.kind === 'bubble') { s.t += dt; s.vx *= Math.exp(-dt * 0.5); s.vx += Math.sign(p.x - s.x) * 1.6 * dt; s.vy += ((p.y + 0.7 - s.y) * 0.5 + Math.sin(s.t * 3) * 1.2 - s.vy) * dt * 1.5; }
      if (s.kind === 'moon') this.steer(s, dt);
      if (s.crawl && !isSolid(this.tile(Math.floor(s.x), Math.floor(s.y - 0.5))) && !isShelf(this.tile(Math.floor(s.x), Math.floor(s.y - 0.5)))) { s.life = 0; continue; }
      const py = s.y; s.x += s.vx * dt; s.y += s.vy * dt;
      const tx = Math.floor(s.x), ty = Math.floor(s.y), t = this.tile(tx, ty);
      if (s.kind === 'ember' && s.vy < 0) { // hops along whatever it lands on
        const fy = Math.floor(s.y - s.r), f = this.tile(tx, fy); if ((isSolid(f) || isShelf(f)) && py - s.r >= fy + 1 - 0.05) { if (s.left-- <= 0) { s.life = 0; this.burst(s); continue; } s.y = fy + 1 + s.r; s.vy = 9.5; this.emit('hop', s.x, s.y); }
      }
      if (isSolid(t)) {
        if (s.own && t === T.BRICK) { this.breakBrick(tx, ty); if (s.kind === 'storm') continue; }
        s.life = 0; this.emit(s.own ? 'pop' : 'puff', s.x, s.y, { kind: s.kind }); if (s.kind === 'ember') this.burst(s); continue;
      }
      if (s.own) {
        if (s.kind === 'gale') for (const o of this.shots) if (o.soft && o.life > 0 && Math.hypot(o.x - s.x, o.y - s.y) < o.r + s.r + 0.15) { o.life = 0; this.emit('puff', o.x, o.y, { kind: o.kind }); }
        for (const e of this.enemies) if (!e.dead && e.mode !== 'faded' && e.mode !== 'under' && !s.hit.includes(e.id) && Math.abs(e.x - s.x) < e.w + s.r && s.y > e.y - s.r && s.y < e.y + e.h + s.r) {
          s.hit.push(e.id); this.hitEnemy(e, s.kind, Math.sign(s.vx) || 1); this.emit('pop', s.x, s.y, { kind: s.kind }); if (s.kind === 'ember') this.burst(s);
          if (!WEAPON[s.kind].pierce) { s.life = 0; break; }
        }
      } else if (this.state === 'play' && Math.abs(p.x - s.x) < p.w + s.r - 0.08 && s.y > p.y - s.r + 0.08 && s.y < p.y + p.h + s.r - 0.08) {
        s.life = 0; if (s.kind !== 'web') this.hurt(s.x); else if (p.inv <= 0) { p.web = 1.7; this.emit('webbed', p.x, p.y + 0.7); }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0 && s.y > -4);
  }
  // A bursting ember also catches whatever stands close by.
  burst(s) { this.emit('blast', s.x, s.y); for (const e of this.enemies) if (!e.dead && !ENEMY[e.type].boss && !s.hit.includes(e.id) && Math.hypot(e.x - s.x, e.y + e.h / 2 - s.y) < 1.5) { s.hit.push(e.id); this.hitEnemy(e, 'ember', Math.sign(e.x - s.x) || 1); } }
  steer(s, dt) {
    const W = WEAPON.moon; let best = W.seek, to = null;
    for (const e of this.enemies) if (!e.dead && e.mode !== 'faded' && e.mode !== 'under' && e.mode !== 'bones') { const d = Math.hypot(e.x - s.x, e.y + e.h / 2 - s.y); if (d < best) { best = d; to = e; } }
    if (!to) return; const a = Math.atan2(s.vy, s.vx), b = Math.atan2(to.y + to.h / 2 - s.y, to.x - s.x); let q = b - a; q = Math.atan2(Math.sin(q), Math.cos(q)); const c = a + Math.max(-7 * dt, Math.min(7 * dt, q)); s.vx = Math.cos(c) * W.speed; s.vy = Math.sin(c) * W.speed;
  }

  // Everything the hero can run into.
  touch() {
    const p = this.p, cy = p.y + p.h / 2;
    for (const c of this.coins) if (!c.got && Math.abs(c.x - p.x) < 0.7 && Math.abs(c.y - cy) < 1.05) { c.got = true; this.addCoin(c.x, c.y); }
    for (const c of this.pages) if (!c.got && Math.abs(c.x - p.x) < 0.8 && Math.abs(c.y - cy) < 1.15) { c.got = true; this.pageCount++; this.emit('page', c.x, c.y); }
    for (const it of this.items) if (it.t > 0.3 && Math.abs(it.x - p.x) < 0.75 && Math.abs(it.y + 0.4 - cy) < 1.15) {
      it.got = true; this.emit('power', it.x, it.y, { kind: it.kind });
      if (it.kind === 'heart') p.hearts = Math.min(3, p.hearts + 1); else { p.power = it.kind; p.gun = 0.15; }
    }
    this.items = this.items.filter((i) => !i.got);
    for (const c of this.checkpoints) if (!c.lit && p.x > c.x - 0.5 && Math.abs(p.x - c.x) < 1.2 && p.y >= c.y - 0.5) {
      c.lit = true; this.spawn = { x: c.x, y: c.y }; p.hearts = Math.max(p.hearts, 2); this.emit('checkpoint', c.x, c.y);
    }
    for (const s of this.springs) if (p.vy <= 0 && Math.abs(p.x - s.x) < 0.95 && p.y >= s.y - 0.1 && p.y < s.y + 0.75) {
      p.vy = s.power || 25; p.jumping = false; p.coyote = 0; p.ride = -1; p.ground = false; s.t = 0; this.emit('spring', s.x, s.y);
    }
    for (let tx = Math.floor(p.x - p.w + 0.1); tx <= Math.floor(p.x + p.w - 0.1); tx++) {
      const ty = Math.floor(p.y + 0.05), t = this.tile(tx, ty);
      if (t === T.LAVA && p.y < ty + 0.7) return this.die();
      if (t === T.SPIKE && p.y < ty + 0.5) { this.hurt(p.x + p.dir * 0.1); if (this.state !== 'play') return; }
    }
    for (const j of this.jets) if (this.jetState(j) === 2 && Math.abs(p.x - j.x) < 0.3 + p.w && p.y < j.y + j.h - 0.2 && p.y + p.h > j.y) { this.hurt(j.x); if (this.state !== 'play') return; }
    for (const e of this.enemies) {
      if (e.dead || e.mode === 'bones' || e.mode === 'faded' || e.mode === 'under') continue;
      if (Math.abs(e.x - p.x) > e.w + p.w - 0.04 || p.y > e.y + e.h || p.y + p.h < e.y) continue;
      const boss = ENEMY[e.type].boss, above = p.vy < 0 && p.y > e.y + e.h * 0.45 && !(e.type === 'yeti' && e.mode === 'roll');
      if (e.type === 'shellback' && e.mode === 'shell') { if (e.inv > 0) continue; if (above) p.vy = 11; e.inv = 0.12; p.pound = 0; this.kick(e, Math.sign(e.x - p.x) || p.dir); }
      else if (above && e.type !== 'thornbud') {
        const how = p.pound ? 'pound' : 'stomp', through = p.pound && !boss && e.type !== 'orc'; this.emit('stomp', p.x, p.y);
        if (e.type === 'shellback' && e.mode === 'slide') this.shell(e); else this.hitEnemy(e, how, p.dir);
        if (through) continue; // a pound doesn't stop for small fry
        p.pound = 0; p.air = 1; p.lastWall = 0; p.coyote = 0; p.vy = boss ? 16 : p.hold ? 17 : 13.5; p.jumping = !boss && p.hold;
        if (boss) p.vx = (e.type === 'dragon' ? e.dir : Math.sign(this.arena.mid - e.x) || 1) * 7;
      } else if (e.mode !== 'stun' && !(e.frozen > 0) && !(boss && e.inv > 0.3) && !(e.grace > 0)) this.hurt(e.x);
      if (this.state !== 'play') return;
    }
    const a = this.arena;
    if (a && !a.active && !this.goal.open && p.x > a.x0 + 3) {
      a.active = true;
      const d = this.makeEnemy(a.boss, a.x1 - 2.6, a.floor + (a.boss === 'king' ? 0 : 12), this.nextId++);
      d.mode = 'enter'; d.side = 1; d.fired = 0; this.enemies.push(d); this.emit('boss', d.x, d.y);
    }
    const g = this.goal;
    if (g?.open && Math.abs(p.x - g.x) < 0.8 && Math.abs(p.y - g.y) < 2) {
      this.state = 'won'; this.stateT = 0; this.shots = []; this.emit('win', g.x, g.y);
    }
  }
}

const P = World.prototype;
const BOSS = { treant: P.stepTreant, toad: P.stepToad, spider: P.stepSpider, griffin: P.stepGriffin, warlord: P.stepWarlord, yeti: P.stepYeti, golem: P.stepGolem, king: P.stepKing, wyrm: P.stepWyrm, dragon: P.stepDragon };
