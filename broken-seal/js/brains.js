// How the ordinary creatures think. Each one notices Malik, shows what it is about to do, does it, then leaves an opening.
import { ENEMY, T, isSolid, isShelf } from './sim.js';

const FALL = 55, TOP = 21;
const go = (e, m) => { e.mode = m; e.modeT = 0; e.fired = 0; };
const gone = (e) => { e.dead = true; e.deadT = 9; };
const footing = (w, x, y) => { const tx = Math.floor(x), ty = Math.floor(y - 0.5), t = w.tile(tx, ty); return (isSolid(t) || isShelf(t)) && w.tile(tx, ty + 1) !== T.SPIKE; };
// Something to land on within a short drop.
const landing = (w, x, y) => { const tx = Math.floor(x); if (isSolid(w.tile(tx, Math.floor(y + 0.3)))) return false; for (let ty = Math.floor(y - 0.5), i = 0; i < 4; i++, ty--) { const t = w.tile(tx, ty); if (t === T.SPIKE || t === T.LAVA) return false; if (isSolid(t) || isShelf(t)) return true; } return false; };
const edge = (w, e, dir = e.dir) => !footing(w, e.x + dir * (e.w + 0.1), e.y);
const fall = (w, e, dt) => { e.vy = Math.max(-TOP, e.vy - FALL * dt); w.move(e, dt); if (e.y < -3) gone(e); };
// The moment of surprise: a mark over the head, and a beat before anything else happens.
function spot(w, e, dx, range, up = 2.5) {
  const near = w.state === 'play' && Math.abs(dx) < range && Math.abs(w.p.y - e.y) < up;
  if (near && !e.seen) { e.seen = true; e.lost = 0; e.pause = 0.28; w.emit('notice', e.x, e.y + e.h); }
  else if (!near && e.seen && (e.lost = (e.lost || 0) + 1) > 240) e.seen = false; else if (near) e.lost = 0;
  return near;
}
const lob = (w, e, kind, T0, dx, o = {}) => { const g = o.g || 15, dy = w.p.y + 0.6 - (e.y + e.h * 0.9), vx = Math.max(-9, Math.min(9, dx / T0)), vy = Math.max(3, Math.min(11, dy / T0 + g * T0 / 2)); w.shots.push({ id: w.nextId++, kind, x: e.x + e.dir * 0.25, y: e.y + e.h * 0.9, vx, vy, g, r: 0.27, life: 3, soft: true }); w.emit(kind === 'fire' ? 'fire' : 'toss', e.x, e.y + e.h); };

function slime(w, e, dt, dx) {
  const near = spot(w, e, dx, 6.5), d = ENEMY.slime;
  if (e.ground) {
    e.vx = 0; const big = near && e.hops >= 1;
    if (e.t > (big ? 1.35 : 1.0)) {
      e.t = 0; if (near) e.dir = Math.sign(dx) || 1;
      const reach = Math.max(-5.2, Math.min(5.2, dx / 0.62));
      if (big && landing(w, e.x + reach * 0.62, e.y) && landing(w, e.x + reach * 0.31, e.y)) { e.hops = 0; e.leap = reach; e.vy = 15.5; w.emit('hop', e.x, e.y + 0.2); }
      else { if (edge(w, e)) e.dir *= -1; e.hops = (e.hops || 0) + 1; e.leap = 0; e.vy = 9; }
    }
  }
  if (!e.ground || e.vy > 0) e.vx = e.leap || e.dir * d.speed;
  fall(w, e, dt); if (e.wall) { e.dir = -e.wall; e.leap = 0; }
}

function goblin(w, e, dt, dx) {
  const near = spot(w, e, dx, 6, 1.8), level = Math.abs(w.p.y - e.y) < 1.2;
  if (e.mode === 'walk') {
    let sp = ENEMY.goblin.speed;
    if (near) { sp = 3.4; if (e.ground && Math.abs(dx) > 0.6) e.dir = Math.sign(dx); e.cool = (e.cool ?? 0.3) - dt; if (level && e.ground && Math.abs(dx) < 2.6 && e.cool <= 0) { go(e, 'windup'); w.emit('draw', e.x, e.y + 0.8); } }
    if (e.ground && edge(w, e)) { if (near) sp = 0; else e.dir *= -1; }
    e.vx = e.dir * sp;
  } else if (e.mode === 'windup') { e.vx = 0; if (e.modeT > 0.42) { go(e, 'lunge'); w.emit('swing', e.x, e.y + 0.7); } }
  else if (e.mode === 'lunge') { e.vx = e.ground && edge(w, e) ? 0 : e.dir * 8.2 * (1 - e.modeT); if (e.modeT > 0.32) go(e, 'rest'); }
  else { e.vx = 0; if (e.modeT > 0.75) { go(e, 'walk'); e.cool = 0.5; } }
  const push = e.vx; fall(w, e, dt);
  if (e.wall) { // climbs a step to keep up the chase
    if (near && e.ground && e.mode === 'walk' && !isSolid(w.tile(Math.floor(e.x + e.wall * 0.9), Math.floor(e.y + 1.1))) && !isSolid(w.tile(Math.floor(e.x + e.wall * 0.9), Math.floor(e.y + 2.1)))) e.vy = 12.5; else if (e.ground && !near) e.dir = -e.wall; else if (!e.ground) e.vx = push;
  }
}

function bat(w, e, dt, dx) {
  const p = w.p, near = spot(w, e, dx, 7, 9);
  if (e.mode === 'walk') {
    e.x += e.dir * ENEMY.bat.speed * dt; if (Math.abs(e.x - e.homeX) > 3) e.dir = -Math.sign(e.x - e.homeX);
    e.y = e.homeY + Math.sin(e.t * 3) * 0.5;
    if (e.modeT > 1.5 && near && Math.abs(dx) < 5.5 && p.y < e.y) { go(e, 'aim'); w.emit('squeak', e.x, e.y); }
  } else if (e.mode === 'aim') { // hangs still, then dives where Malik is
    e.dir = Math.sign(dx) || 1; if (e.modeT > 0.45) { go(e, 'swoop'); e.fromX = e.x; e.fromY = e.y; e.reach = Math.max(-5, Math.min(5, dx)); e.depth = Math.max(0.4, Math.min(5, e.y - p.y - 0.5)); }
  } else {
    const k = Math.min(1, e.modeT / 1.35); e.x = e.fromX + e.reach * 2 * k; e.y = e.fromY - Math.sin(k * Math.PI) * e.depth;
    if (k >= 1) { go(e, 'walk'); e.homeX = e.x; e.homeY = e.y; }
  }
}

function skeleton(w, e, dt, dx) {
  const p = w.p, near = spot(w, e, dx, 7.5, 2.8), a = Math.abs(dx), level = Math.abs(p.y - e.y) < 1.2; e.cool = (e.cool ?? 0.8) - dt;
  if (e.mode === 'bones') { e.vx = 0; if (e.modeT > 4 && a > 0.9) { go(e, 'walk'); e.h = ENEMY.skeleton.h * e.k; } }
  else if (e.mode === 'slash') {
    e.vx = e.modeT > 0.45 && e.modeT < 0.6 && !edge(w, e) ? e.dir * 5 : 0;
    if (!e.fired && e.modeT > 0.45) { e.fired = 1; w.emit('swing', e.x, e.y + 1); }
    if (e.modeT > 0.45 && e.modeT < 0.65 && dx * e.dir > -0.2 && dx * e.dir < 1.35 && p.y < e.y + 1.5 && p.y + p.h > e.y && w.state === 'play') w.hurt(e.x);
    if (e.modeT > 1.25) { go(e, 'walk'); e.cool = 0.9; }
  } else if (e.mode === 'toss') {
    e.vx = 0; e.dir = Math.sign(dx) || e.dir; if (!e.fired && e.modeT > 0.5) { e.fired = 1; lob(w, e, 'bone', 0.85, dx); } if (e.modeT > 0.85) { go(e, 'walk'); e.cool = 2.2; }
  } else {
    let sp = ENEMY.skeleton.speed;
    if (near && e.ground) { if (a > 0.6) e.dir = Math.sign(dx); if (e.cool <= 0) { if (a < 1.9 && level) go(e, 'slash'); else if (a > 3 && a < 7.5) go(e, 'toss'); } if (a > 3 && a < 4.5) sp *= 0.4; }
    if (e.ground && edge(w, e)) { if (near) sp = 0; else e.dir *= -1; } e.vx = e.mode === 'walk' ? e.dir * sp : 0;
  }
  fall(w, e, dt); if (e.wall && !near) e.dir = -e.wall;
}

function orc(w, e, dt, dx) {
  const sees = Math.abs(w.p.y - e.y) < 1.5 && spot(w, e, dx, 7); let sp = ENEMY.orc.speed;
  if (e.mode === 'walk') {
    if (sees && e.modeT > 1.0) { e.dir = Math.sign(dx) || 1; if (Math.abs(dx) < 2.6) { go(e, 'raise'); w.emit('grunt', e.x, e.y + 1); } else { go(e, 'windup'); w.emit('grunt', e.x, e.y + 1); } sp = 0; }
  } else if (e.mode === 'windup') { sp = 0; if (e.modeT > 0.55) go(e, 'charge'); }
  else if (e.mode === 'charge') { sp = 6.4; if (e.modeT > 1.1) go(e, 'walk'); }
  else if (e.mode === 'raise') { // pounds the ground: the shake runs along the floor both ways, so jump it
    sp = 0; if (!e.fired && e.modeT > 0.62) { e.fired = 1; w.emit('thump', e.x, e.y); for (const s of [-1, 1]) w.shots.push({ id: w.nextId++, kind: 'quake', x: e.x + s * 0.8, y: e.y + 0.28, vx: s * 7, vy: 0, r: 0.3, life: 0.6, crawl: true }); }
    if (e.modeT > 1.3) go(e, 'walk');
  }
  if (e.ground && edge(w, e)) { e.dir *= -1; if (e.mode === 'charge') go(e, 'walk'); }
  e.vx = e.dir * sp; fall(w, e, dt); if (e.wall) { if (e.mode === 'charge') { go(e, 'stun'); w.emit('thump', e.x - e.wall * -0.6, e.y); } e.dir = -e.wall; }
}

function wraith(w, e, dt, dx) {
  const p = w.p, near = spot(w, e, dx, 8, 7), dy = p.y + 0.3 - e.y, far = Math.hypot(dx, dy) || 1; let tx = 0, ty = 0, a = 3;
  if (e.mode !== 'lunge' && Math.abs(dx) > 0.3) e.dir = Math.sign(dx);
  if (e.mode === 'walk') {
    if (e.modeT > 2.6) { go(e, 'faded'); w.emit('fade', e.x, e.y + 0.6); }
    else if (near) { tx = dx / far * 1.9; ty = dy / far * 1.9; } else if (Math.abs(e.homeX - e.x) > 0.4) { tx = Math.sign(e.homeX - e.x) * 1.2; ty = Math.sign(e.homeY - e.y) * 0.8; }
  } else if (e.mode === 'faded') {
    if (e.modeT > 1.25) { // steps out of the dark at Malik's back
      go(e, 'gather'); if (near && p.ground) { const x = p.x - p.dir * 3.1; if (!isSolid(w.tile(Math.floor(x), Math.floor(p.y + 0.9)))) { e.x = x; e.y = p.y + 0.35; e.vx = e.vy = 0; e.dir = p.dir; } } w.emit('fade', e.x, e.y + 0.6);
    }
  } else if (e.mode === 'gather') { if (e.modeT > 0.6) { if (near) { go(e, 'lunge'); w.emit('wail', e.x, e.y + 0.8); } else go(e, 'walk'); } }
  else { tx = e.dir * 6.4; a = 12; if (e.modeT > 0.62) go(e, 'walk'); }
  const k = 1 - Math.exp(-dt * a); e.vx += (tx - e.vx) * k; e.vy += (ty + Math.sin(e.t * 2.4) * 0.5 - e.vy) * k; e.x += e.vx * dt; e.y += e.vy * dt;
}

function imp(w, e, dt, dx) { // keeps its distance, lobs embers, springs away when crowded
  const a = Math.abs(dx), near = spot(w, e, dx, 10, 6), away = -Math.sign(dx) || 1; e.cool = (e.cool || 0) - dt; if (e.mode !== 'flip') e.dir = Math.sign(dx) || 1;
  if (e.mode === 'flip') { e.vx = -e.dir * 5; if (e.ground && e.modeT > 0.1) go(e, 'walk'); }
  else if (e.mode === 'throw') {
    e.vx = 0; const n = e.volley || 1; if (e.fired < n && e.modeT > 0.5 + e.fired * 0.22) { lob(w, e, 'fire', 0.95 - e.fired * 0.14, dx + e.fired * e.dir * 0.7); e.fired++; }
    if (e.modeT > 0.55 + n * 0.25) go(e, 'walk');
  } else {
    const back = a < 3.5 ? -1 : a > 6.5 && near ? 1 : 0; e.vx = back && e.ground && !edge(w, e, e.dir * back) ? e.dir * back * ENEMY.imp.speed : 0;
    if (a < 1.9 && e.ground && e.cool <= 0 && near && landing(w, e.x + away * 2, e.y) && landing(w, e.x + away * 1, e.y)) { go(e, 'flip'); e.cool = 3.2; e.vy = 10.5; w.emit('hop', e.x, e.y + 0.3); }
    else if (e.modeT > 1.7 && near) { e.turn = (e.turn || 0) + 1; e.volley = e.elite ? 3 : e.turn % 2 ? 1 : 2; go(e, 'throw'); }
  }
  fall(w, e, dt);
}

// Shellback: harmless-looking until its shell gets moving. A sliding shell bowls over everything in its way, Malik included.
function shellback(w, e, dt, dx) {
  const d = ENEMY.shellback; e.grace = Math.max(0, (e.grace || 0) - dt);
  if (e.mode === 'shell') { e.vx = 0; if (e.modeT > 5.5) { go(e, 'walk'); e.h = d.h * e.k; } }
  else if (e.mode === 'slide') {
    e.vx = e.dir * 11.5;
    for (const o of w.enemies) if (o !== e && !o.dead && !ENEMY[o.type].boss && o.mode !== 'faded' && Math.abs(o.x - e.x) < o.w + e.w && o.y < e.y + e.h && o.y + o.h > e.y) { if (o.mode === 'slide') { o.dir = -o.dir; e.dir = -e.dir; } else w.killEnemy(o, e.dir); }
    const tx = Math.floor(e.x + e.dir * (e.w + 0.25)), ty = Math.floor(e.y + 0.3); if (w.tile(tx, ty) === T.BRICK) w.breakBrick(tx, ty); if (e.modeT > 9) go(e, 'shell');
  } else { const near = spot(w, e, dx, 5, 1.5); if (e.ground && edge(w, e)) e.dir *= -1; e.vx = e.dir * d.speed * (near ? 1.5 : 1); }
  fall(w, e, dt); if (e.wall) { e.dir = -e.wall; if (e.mode === 'slide') { w.emit('knock', e.x + e.wall * 0.4, e.y + 0.3); e.grace = Math.min(e.grace, 0); } }
}

// Thornbud: rooted, spiny on top. Shut it shrugs things off; it has to open to spit.
function thornbud(w, e, dt, dx) {
  const near = spot(w, e, dx, 9.5, 6); e.dir = Math.sign(dx) || 1; e.vx = 0;
  if (e.mode === 'walk') go(e, 'shut'); else if (e.mode === 'shut') { if (e.modeT > 1.25 && near) go(e, 'open'); }
  else { const n = e.elite ? 5 : 3; if (e.fired < n && e.modeT > 0.55 + e.fired * 0.24) { lob(w, e, 'seed', 0.8 + (e.fired % 3) * 0.12, dx + (e.fired - 1) * 0.9, { g: 17 }); e.fired++; } if (e.modeT > 2.3 + n * 0.1) go(e, 'shut'); }
  fall(w, e, dt);
}

const BRAIN = { slime, goblin, bat, skeleton, orc, wraith, imp, shellback, thornbud };
export function think(w, e, dt) {
  const dx = w.p.x - e.x; if (Math.abs(dx) > 20) { if (e.mode === 'slide') gone(e); return; }
  e.t += dt; e.modeT += dt;
  if (e.pause > 0) { e.pause -= dt; if (!ENEMY[e.type].flies) { e.vx = 0; fall(w, e, dt); } return; }
  if (e.mode === 'stun') { if (e.modeT > (ENEMY[e.type].flies ? 0.4 : 1.3)) go(e, 'walk'); if (!ENEMY[e.type].flies) { e.vx *= Math.exp(-dt * 6); fall(w, e, dt); } return; }
  BRAIN[e.type](w, e, dt, dx);
}
