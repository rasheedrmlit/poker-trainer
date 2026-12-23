// Game rules only: no rendering, no DOM. Runs in the browser and in Node tests.
// Units are tiles, y points up. Bodies have x = centre, y = feet, w = half width.

export const T = { AIR: 0, GROUND: 1, STONE: 2, BRICK: 3, MYSTERY: 4, USED: 5, PLANK: 6, SPIKE: 7, LAVA: 8, CRUMBLE: 9 };
export const STEP = 1 / 120;
export const YOYO_TIME = 0.42;
const YOYO_REACH = 3.4;
const isSolid = (t) => t >= T.GROUND && t <= T.USED;
const isShelf = (t) => t === T.PLANK || t === T.CRUMBLE; // stand on it, jump up through it
const CRUMBLE_HOLD = 0.5, CRUMBLE_BACK = 3.2;

const RUN = 8, ACCEL = 46, AIR_ACCEL = 34, FRICTION = 52;
const JUMP = 18.5, G_UP = 38, G_CUT = 95, G_DOWN = 55, MAX_FALL = 21;
const COYOTE = 0.1, BUFFER = 0.13;

export const ENEMY = {
  slime: { w: 0.45, h: 0.75, hp: 1, speed: 2.4 },
  goblin: { w: 0.4, h: 1.15, hp: 1, speed: 2.2 },
  bat: { w: 0.42, h: 0.6, hp: 1, speed: 2.6, flies: true },
  skeleton: { w: 0.36, h: 1.5, hp: 1, speed: 1.7 },
  orc: { w: 0.6, h: 1.8, hp: 2, speed: 1.4 },
  wraith: { w: 0.4, h: 1.2, hp: 1, speed: 1.9, flies: true },
  imp: { w: 0.36, h: 1.0, hp: 1, speed: 1.6 },
  warlord: { w: 0.9, h: 2.7, hp: 6, speed: 2.2, boss: true, name: 'Grumgar the Warlord' },
  king: { w: 0.55, h: 2.5, hp: 7, speed: 2, boss: true, name: 'The Hollow King' },
  dragon: { w: 1.5, h: 2.7, hp: 9, speed: 0, flies: true, boss: true, name: 'Inkwing the Dragon' },
};

export class World {
  constructor(level, carry = {}) {
    this.w = level.w; this.h = level.h;
    this.grid = level.grid.slice();
    this.contents = { ...level.contents };
    this.coins = level.coins.map((c, id) => ({ id, x: c[0], y: c[1], got: false }));
    this.pages = level.pages.map((c, id) => ({ id, x: c[0], y: c[1], got: false }));
    this.enemies = level.enemies.map((e, i) => this.makeEnemy(e.type, e.x, e.y, i));
    this.nextId = 1000;
    this.platforms = level.platforms.map((p) => ({ ...p, x: p.ax, y: p.ay, dx: 0, dy: 0 }));
    this.springs = level.springs.map((s) => ({ ...s, t: 9 }));
    this.checkpoints = level.checkpoints.map((c) => ({ ...c, lit: false }));
    this.goal = level.goal ? { ...level.goal, open: !level.arena } : null;
    this.arena = level.arena ? { ...level.arena, active: false } : null;
    this.jets = level.jets || []; this.winds = level.winds || []; this.ice = level.ice || []; this.crumbs = {};
    this.items = []; this.shots = []; this.events = [];
    this.spawn = { ...level.spawn };
    this.time = 0; this.seed = 7; this.state = 'play'; this.stateT = 0;
    this.lives = carry.lives ?? 3; this.coinCount = 0; this.pageCount = 0; this.kills = 0;
    this.p = this.makePlayer();
    if (carry.comet) this.p.comet = true;
  }

  makePlayer() {
    return { x: this.spawn.x, y: this.spawn.y, w: 0.32, h: 1.55, vx: 0, vy: 0, dir: 1, ground: false,
      coyote: 0, buffer: 0, jumping: false, hearts: 3, inv: 0, comet: false, yo: null, cool: 0, ride: -1, drop: 0, hurtT: 0 };
  }

  makeEnemy(type, x, y, id) {
    const d = ENEMY[type];
    return { id, type, x, y, homeX: x, homeY: y, w: d.w, h: d.h, hp: d.hp, vx: 0, vy: 0, dir: -1,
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
    this.time += dt; this.stateT += dt;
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
    this.stepShots(dt); this.stepCrumbs(dt);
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
    p.inv = Math.max(0, p.inv - dt); p.cool = Math.max(0, p.cool - dt);
    p.drop = Math.max(0, p.drop - dt); p.hurtT = Math.max(0, p.hurtT - dt);
    p.coyote -= dt; p.buffer -= dt;

    const slick = p.ground && p.ride < 0 && this.ice.some(([a, b]) => p.x > a && p.x < b);
    const want = p.hurtT > 0 ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (want) {
      if (!p.yo) p.dir = want;
      const turning = want * p.vx < 0 ? 1.7 : 1;
      p.vx += want * (slick ? 17 : p.ground ? ACCEL : AIR_ACCEL) * turning * dt;
      p.vx = Math.max(-RUN, Math.min(RUN, p.vx));
    } else {
      const f = (slick ? 5 : p.ground ? FRICTION : 14) * dt;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    if (inp.jumpPressed) p.buffer = BUFFER;
    if (p.buffer > 0 && p.coyote > 0) {
      if (inp.down && p.onPlank) { p.drop = 0.2; p.ground = false; }
      else { p.vy = JUMP; p.jumping = true; this.emit('jump', p.x, p.y); }
      p.buffer = 0; p.coyote = 0; p.ride = -1;
    }
    if (p.vy > 0 && p.jumping && !inp.jump) p.vy -= (G_CUT - G_UP) * dt;
    p.vy = Math.max(-MAX_FALL, p.vy - (p.vy > 0 ? G_UP : G_DOWN) * dt);
    for (const w of this.winds) if (p.x > w.x0 && p.x < w.x1 && p.y > w.y0 && p.y < w.y1 && p.vy < w.up) { p.vy = Math.min(w.up, p.vy + 105 * dt); p.jumping = false; p.wind = 0.15; }
    p.wind = Math.max(0, (p.wind || 0) - dt);
    if (p.vy <= 0) p.jumping = false;

    if (p.ride >= 0) { const m = this.platforms[p.ride]; p.x += m.dx; }
    const prevY = p.y, was = p.ground, fall = p.vy;
    this.move(p, dt);
    const last = p.ride; p.ride = -1;
    if (p.vy <= 0 && !p.ground && p.drop <= 0) this.platforms.forEach((m, i) => {
      const top = m.y, tol = last === i ? 0.3 : 0.06;
      if (Math.abs(p.x - m.x) < m.w / 2 + p.w - 0.05 && prevY >= top - m.dy - tol && p.y <= top + (last === i ? 0.1 : 0)) {
        p.y = top; p.vy = 0; p.ground = true; p.ride = i;
      }
    });
    if (p.ground) { p.coyote = COYOTE; if (!was && fall < -8) this.emit('land', p.x, p.y); }
    if (p.ground && p.onPlank) for (let tx = Math.floor(p.x - p.w + 0.03); tx <= Math.floor(p.x + p.w - 0.03); tx++) {
      const ty = Math.round(p.y) - 1, k = tx + ',' + ty;
      if (this.tile(tx, ty) === T.CRUMBLE && !this.crumbs[k]) { this.crumbs[k] = { t: 0, x: tx, y: ty, gone: false }; this.emit('crack', tx + 0.5, ty + 1, { tx, ty }); }
    }
    if (p.bumpX >= 0) this.bump(p.bumpX, p.bumpY);

    if (this.arena?.active) p.x = Math.max(this.arena.x0 + p.w, Math.min(this.arena.x1 - p.w, p.x));

    if (inp.attackPressed && !p.yo && p.cool <= 0) {
      p.yo = { t: 0, dir: p.dir, hit: [] };
      this.emit('throw', p.x, p.y);
      if (p.comet) this.shots.push({ id: this.nextId++, kind: 'comet', x: p.x + p.dir * 0.7, y: p.y + 0.85, vx: p.dir * 15, vy: 0, r: 0.3, life: 0.9 });
    }
    if (p.yo) this.stepYoyo(p, dt);
    if (p.y < -3) this.die();
  }

  yoyoPos() {
    const { p } = this;
    return { x: p.x + p.yo.dir * (0.4 + Math.sin(Math.PI * p.yo.t / YOYO_TIME) * YOYO_REACH), y: p.y + 0.85 };
  }

  stepYoyo(p, dt) {
    p.yo.t += dt;
    if (p.yo.t >= YOYO_TIME) { p.yo = null; p.cool = 0.08; return; }
    const q = this.yoyoPos(), x0 = Math.min(p.x, q.x - 0.3), x1 = Math.max(p.x, q.x + 0.3);
    for (const e of this.enemies) {
      if (e.dead || p.yo.hit.includes(e.id)) continue;
      if (e.x + e.w > x0 && e.x - e.w < x1 && e.y < q.y + 0.4 && e.y + e.h > q.y - 0.4) {
        p.yo.hit.push(e.id); this.hitEnemy(e, 'yoyo', p.yo.dir);
      }
    }
    for (const s of this.shots) if (s.kind === 'fire' && s.x > x0 && s.x < x1 && Math.abs(s.y - q.y) < 0.6) {
      s.life = 0; this.emit('puff', s.x, s.y);
    }
    const tx = Math.floor(q.x + p.yo.dir * 0.2), ty = Math.floor(q.y);
    if (this.tile(tx, ty) === T.BRICK) this.breakBrick(tx, ty);
  }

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
    if (p.inv > 0 || this.state !== 'play') return;
    p.inv = 1.6; p.hurtT = 0.22; p.vx = (p.x < fromX ? -1 : 1) * 6; p.vy = 9; p.jumping = false; p.ride = -1;
    this.emit('hurt', p.x, p.y + 0.8);
    if (p.comet) { p.comet = false; return; }
    if (--p.hearts <= 0) this.die();
  }

  die() {
    if (this.state !== 'play') return;
    this.p.hearts = 0; this.p.yo = null; this.p.vx = 0; this.p.vy = 15;
    this.state = 'dying'; this.stateT = 0; this.emit('die', this.p.x, this.p.y);
  }

  respawn() {
    if (this.lives <= 0) { this.state = 'over'; this.stateT = 0; this.emit('over', this.p.x, this.p.y); return; }
    this.lives--; this.p = this.makePlayer(); this.p.inv = 2; this.state = 'play'; this.shots = [];
    if (this.arena?.active) {
      this.arena.active = false;
      this.enemies = this.enemies.filter((e) => !ENEMY[e.type].boss && !e.summoned);
    }
    this.emit('respawn', this.p.x, this.p.y);
  }

  // --- creatures ---------------------------------------------------------

  hitEnemy(e, how, dir) {
    if (e.dead || e.inv > 0) return;
    if (e.type === 'dragon') {
      e.hp--; e.inv = 0.9; this.emit('bosshit', e.x, e.y + 2);
      if (e.hp <= 0) return this.killEnemy(e, dir);
      if (e.hp === 4) { this.emit('roar', e.x, e.y); for (const s of [-1, 1]) this.summon('bat', this.arena.mid + s * 3, 6); }
      return;
    }
    if (e.type === 'warlord') {
      if (how !== 'stomp' && e.mode !== 'stun' && dir === -e.dir) { this.emit('clang', e.x + e.dir, e.y + 1.4); return; }
      e.hp--; e.inv = 1; this.emit('bosshit', e.x, e.y + 1.8);
      if (e.hp <= 0) return this.killEnemy(e, dir);
      if (e.hp === 3) this.emit('roar', e.x, e.y);
      if (e.mode === 'stun') { e.mode = 'walk'; e.modeT = 0; }
      return;
    }
    if (e.type === 'king') {
      e.hp--; e.inv = 1.8; this.emit('bosshit', e.x, e.y + 1.8);
      if (e.hp <= 0) return this.killEnemy(e, dir);
      e.mode = 'bones'; e.modeT = 0; e.vx = 0; e.moved = false; this.emit('bones', e.x, e.y + 0.6);
      if (e.hp === 4) { this.emit('roar', e.x, e.y); for (const s of [-1, 1]) this.summon('wraith', this.arena.mid + s * 7, 3); }
      return;
    }
    if (e.type === 'wraith' && e.mode === 'faded') return;
    if (e.type === 'skeleton' && how === 'stomp') {
      e.mode = 'bones'; e.modeT = 0; e.vx = 0; e.h = 0.4; this.emit('bones', e.x, e.y + 0.4); return;
    }
    if (e.type === 'orc' && how !== 'stomp' && e.mode !== 'stun' && dir === -e.dir) {
      this.emit('clang', e.x + e.dir * 0.6, e.y + 0.9); e.x += dir * 0.1; return;
    }
    if (--e.hp <= 0) this.killEnemy(e, dir);
    else { e.mode = 'stun'; e.modeT = 0; e.inv = 0.25; this.emit('hit', e.x, e.y + 1); }
  }

  summon(type, x, up) {
    const b = this.makeEnemy(type, x, this.arena.floor + up, this.nextId++);
    b.summoned = true; this.enemies.push(b);
  }

  killEnemy(e, dir) {
    e.dead = true; e.deadT = 0; e.vy = 9; e.vx = dir * 4; this.kills++;
    this.emit('kill', e.x, e.y + e.h / 2, { kind: e.type });
    if (ENEMY[e.type].boss) {
      this.shots = []; e.vx = 0; this.goal.open = true; this.emit('bossdead', e.x, e.y + 1.5);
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
    if (e.type === 'dragon') return this.stepDragon(e, dt);
    if (e.type === 'warlord') return this.stepWarlord(e, dt);
    if (e.type === 'king') return this.stepKing(e, dt);
    if (Math.abs(dx) > 20) return;
    e.t += dt; e.modeT += dt;

    if (e.type === 'bat') {
      if (e.mode === 'walk') {
        e.x += e.dir * d.speed * dt;
        if (Math.abs(e.x - e.homeX) > 3) e.dir = -Math.sign(e.x - e.homeX);
        e.y = e.homeY + Math.sin(e.t * 3) * 0.5;
        if (e.modeT > 1.6 && Math.abs(dx) < 5 && p.y < e.y) { e.mode = 'swoop'; e.modeT = 0; e.dir = Math.sign(dx) || 1; e.fromY = e.y; e.depth = Math.min(5, e.y - p.y - 0.5); }
      } else {
        const k = e.modeT / 1.5;
        e.x += e.dir * 4.6 * dt; e.y = e.fromY - Math.sin(Math.min(1, k) * Math.PI) * e.depth;
        if (k >= 1) { e.mode = 'walk'; e.modeT = 0; e.homeX = e.x; e.homeY = e.y; }
      }
      return;
    }

    if (e.type === 'wraith') { // drifts at Malik while solid, slips out of reach while faded
      if (e.mode === 'walk' && e.modeT > 2.6) { e.mode = 'faded'; e.modeT = 0; } else if (e.mode === 'faded' && e.modeT > 1.5) { e.mode = 'walk'; e.modeT = 0; }
      const dy = p.y + 0.3 - e.y, far = Math.hypot(dx, dy); if (Math.abs(dx) > 0.3) e.dir = Math.sign(dx);
      let tx = 0, ty = 0; if (e.mode === 'walk' && far < 8 && this.state === 'play') { tx = dx / far * d.speed; ty = dy / far * d.speed; } else if (Math.abs(e.homeX - e.x) > 0.4 && far >= 8) { tx = Math.sign(e.homeX - e.x) * 1.2; ty = Math.sign(e.homeY - e.y) * 0.8; }
      const a = 1 - Math.exp(-dt * 3); e.vx += (tx - e.vx) * a; e.vy += (ty + Math.sin(e.t * 2.4) * 0.5 - e.vy) * a; e.x += e.vx * dt; e.y += e.vy * dt; return;
    }

    e.vy = Math.max(-MAX_FALL, e.vy - G_DOWN * dt);
    const edge = () => {
      const tx = Math.floor(e.x + e.dir * (e.w + 0.1)), ty = Math.floor(e.y - 0.5), t = this.tile(tx, ty), f = this.tile(tx, ty + 1);
      return !(isSolid(t) || isShelf(t)) || f === T.SPIKE;
    };
    if (e.type === 'slime') {
      if (e.ground) { e.vx = 0; if (e.t > 1.1) { if (edge()) e.dir *= -1; e.t = 0; e.vy = 9; e.vx = e.dir * d.speed; } }
      else e.vx = e.dir * d.speed;
    } else if (e.type === 'imp') { // keeps its distance and lobs embers
      e.dir = Math.sign(dx) || 1;
      if (e.mode === 'walk') {
        const back = Math.abs(dx) < 3.5 ? -1 : Math.abs(dx) > 6.5 && Math.abs(dx) < 10 ? 1 : 0, was = e.dir; e.dir *= back || 1; e.vx = back && e.ground && !edge() ? e.dir * d.speed : 0; e.dir = was;
        if (e.modeT > 1.7 && Math.abs(dx) < 10 && Math.abs(p.y - e.y) < 6) { e.mode = 'throw'; e.modeT = 0; e.fired = 0; }
      } else {
        e.vx = 0;
        if (!e.fired && e.modeT > 0.5) { e.fired = 1; const T0 = 0.95, vx = Math.max(-9, Math.min(9, dx / T0)); this.shots.push({ id: this.nextId++, kind: 'fire', x: e.x, y: e.y + 1.1, vx, vy: 7, g: 15, r: 0.28, life: 3 }); this.emit('fire', e.x, e.y + 1); }
        if (e.modeT > 0.8) { e.mode = 'walk'; e.modeT = 0; }
      }
    } else if (e.mode === 'bones') {
      if (e.modeT > 4 && Math.abs(dx) > 0.9) { e.mode = 'walk'; e.modeT = 0; e.h = d.h; }
    } else if (e.mode === 'stun') {
      e.vx = 0; if (e.modeT > 1.3) { e.mode = 'walk'; e.modeT = 0; }
    } else {
      let sp = d.speed;
      const sees = Math.abs(p.y - e.y) < 1.5;
      if (e.type === 'orc') {
        if (e.mode === 'walk' && sees && Math.abs(dx) < 7 && e.modeT > 1.2) { e.mode = 'windup'; e.modeT = 0; e.dir = Math.sign(dx) || 1; }
        if (e.mode === 'windup') { sp = 0; if (e.modeT > 0.55) { e.mode = 'charge'; e.modeT = 0; } }
        if (e.mode === 'charge') { sp = 6; if (e.modeT > 1.1) { e.mode = 'walk'; e.modeT = 0; } }
      }
      if (e.type === 'goblin' && sees && Math.abs(dx) < 5) sp = 3.3;
      if (e.ground && edge()) { e.dir *= -1; if (e.mode === 'charge') { e.mode = 'walk'; e.modeT = 0; } }
      e.vx = e.dir * sp;
    }
    this.move(e, dt);
    if (e.wall) { e.dir = -e.wall; if (e.mode === 'charge') { e.mode = 'stun'; e.modeT = 0; } }
    if (e.y < -3) { e.dead = true; e.deadT = 9; }
  }

  stepDragon(e, dt) {
    const a = this.arena, angry = e.hp <= 4, p = this.p;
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
        this.shots.push({ id: this.nextId++, kind: 'fire', x: e.x + e.dir * 2, y: a.floor + (high ? 2.35 : 0.5), vx: e.dir * (angry ? 9 : 7.5), vy: 0, r: 0.34, life: 5 });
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
        this.shots.push({ id: this.nextId++, kind: 'fire', x: e.x, y: e.y, vx: (this.rnd() - 0.5) * 3, vy: -5, g: 6, r: 0.34, life: 4 });
        this.emit('fire', e.x, e.y);
      }
      if (k >= 1) { e.side *= -1; go('perch'); this.emit('slam', e.x, e.y); }
    }
    void p;
  }

  wave(x, dir, speed, up = 0.45) { this.shots.push({ id: this.nextId++, kind: 'wave', x, y: this.arena.floor + up, vx: dir * speed, vy: 0, r: 0.42, life: 4 }); }

  // Grumgar: charges until he meets the arena wall and dazes himself, or leaps and shakes the floor.
  stepWarlord(e, dt) {
    const a = this.arena, angry = e.hp <= 3, p = this.p, dx = p.x - e.x, lo = a.x0 + e.w + 0.2, hi = a.x1 - e.w - 0.2;
    e.modeT += dt; e.t += dt; e.ground = e.mode !== 'leap' && e.mode !== 'enter'; e.vx = 0;
    const go = (m) => { e.mode = m; e.modeT = 0; };
    if (e.mode === 'enter') {
      const k = Math.min(1, e.modeT / 0.9); e.y = a.floor + 10 * (1 - k * k); e.dir = -1;
      if (k >= 1) { go('walk'); this.emit('slam', e.x, e.y); this.emit('roar', e.x, e.y); }
      return;
    }
    if (e.mode === 'walk') {
      e.dir = Math.sign(dx) || 1; e.vx = e.dir * (angry ? 3 : 2.2);
      if (e.modeT > (angry ? 0.8 : 1.2)) { e.fired = (e.fired || 0) + 1; go(e.fired % 2 ? 'windup' : 'crouch'); }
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
    const a = this.arena, angry = e.hp <= 4, p = this.p, dx = p.x - e.x, lo = a.x0 + 1.5, hi = a.x1 - 1.5;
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

  stepShots(dt) {
    const p = this.p;
    for (const s of this.shots) {
      s.life -= dt; if (s.g) s.vy -= s.g * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const tx = Math.floor(s.x), ty = Math.floor(s.y), t = this.tile(tx, ty);
      if (isSolid(t)) { s.life = 0; this.emit('puff', s.x, s.y); if (s.kind === 'comet' && t === T.BRICK) this.breakBrick(tx, ty); continue; }
      if (s.kind === 'comet') {
        for (const e of this.enemies) if (!e.dead && Math.abs(e.x - s.x) < e.w + s.r && s.y > e.y - s.r && s.y < e.y + e.h + s.r) {
          s.life = 0; this.hitEnemy(e, 'comet', Math.sign(s.vx)); this.emit('puff', s.x, s.y); break;
        }
      } else if (this.state === 'play' && Math.abs(p.x - s.x) < p.w + s.r - 0.08 && s.y > p.y - s.r + 0.08 && s.y < p.y + p.h + s.r - 0.08) {
        s.life = 0; this.hurt(s.x);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  // Everything the hero can run into.
  touch() {
    const p = this.p, cy = p.y + p.h / 2;
    for (const c of this.coins) if (!c.got && Math.abs(c.x - p.x) < 0.7 && Math.abs(c.y - cy) < 1.05) { c.got = true; this.addCoin(c.x, c.y); }
    for (const c of this.pages) if (!c.got && Math.abs(c.x - p.x) < 0.8 && Math.abs(c.y - cy) < 1.15) { c.got = true; this.pageCount++; this.emit('page', c.x, c.y); }
    for (const it of this.items) if (it.t > 0.3 && Math.abs(it.x - p.x) < 0.75 && Math.abs(it.y + 0.4 - cy) < 1.15) {
      it.got = true; this.emit('power', it.x, it.y, { kind: it.kind });
      if (it.kind === 'heart') p.hearts = Math.min(3, p.hearts + 1); else p.comet = true;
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
      if (e.dead || e.mode === 'bones' || e.mode === 'faded') continue;
      if (Math.abs(e.x - p.x) > e.w + p.w - 0.04 || p.y > e.y + e.h || p.y + p.h < e.y) continue;
      if (p.vy < 0 && p.y > e.y + e.h * 0.45) {
        this.emit('stomp', p.x, p.y);
        this.hitEnemy(e, 'stomp', p.dir);
        const boss = ENEMY[e.type].boss; p.vy = boss ? 16 : 13.5; p.jumping = false; p.coyote = 0;
        if (boss) p.vx = (e.type === 'dragon' ? e.dir : Math.sign(this.arena.mid - e.x) || 1) * 7;
      } else if (e.mode !== 'stun' && !(ENEMY[e.type].boss && e.inv > 0.3)) this.hurt(e.x);
      if (this.state !== 'play') return;
    }
    const a = this.arena;
    if (a && !a.active && !this.goal.open && p.x > a.x0 + 3) {
      a.active = true;
      const d = this.makeEnemy(a.boss || 'dragon', a.x1 - 2.6, a.floor + (a.boss === 'king' ? 0 : 9), this.nextId++);
      d.mode = 'enter'; d.side = 1; d.fired = 0; this.enemies.push(d); this.emit('boss', d.x, d.y);
    }
    const g = this.goal;
    if (g?.open && Math.abs(p.x - g.x) < 0.8 && Math.abs(p.y - g.y) < 2) {
      this.state = 'won'; this.stateT = 0; this.shots = []; this.emit('win', g.x, g.y);
    }
  }
}
