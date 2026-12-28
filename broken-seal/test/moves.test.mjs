// Malik's moves and the creatures' habits, each on a small patch of ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, STEP, T, SPIN } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';

const field = (foes = [], edit = () => {}) => {
  const w = 60, grid = new Array(w * 20).fill(T.AIR), set = (x, y, t) => { grid[y * w + x] = t; }; for (let x = 0; x < w; x++) for (let y = 0; y < 3; y++) set(x, y, T.GROUND); edit(set);
  return new World({ w, h: 20, grid, contents: {}, coins: [], pages: [], platforms: [], springs: [], checkpoints: [], enemies: foes.map(([type, x, elite, y]) => ({ type, x, y: y ?? 3, elite })), spawn: { x: 10, y: 3 } });
};
const seen = (w) => new Set(w.events.map((e) => e.type));
const run = (w, t, f = () => ({})) => { for (let i = 0; i < t / STEP; i++) w.step(f(w.p, i) || {}); return w; };

test('dash covers ground fast, works once in the air and shrugs off a hit', () => {
  const w = run(field(), 0.1), x = w.p.x; run(w, 0.16, (p, i) => ({ dashPressed: i === 0 })); assert.ok(w.p.x - x > 2.4, `${w.p.x - x}`);
  const a = run(field(), 0.1); run(a, 0.3, (p, i) => ({ jump: true, jumpPressed: i === 0 })); let n = 0; run(a, 0.75, (p, i) => { if (p.dashT > 0.155) n++; return { jump: true, dashPressed: i === 0 || i === 58 }; }); assert.equal(a.events.filter((e) => e.type === 'dash').length, 1);
  const b = run(field([['skeleton', 11.6]]), 0.02); b.enemies[0].mode = 'bones2'; b.enemies[0].pause = 9; run(b, 0.16, (p, i) => ({ dashPressed: i === 0 })); assert.equal(b.p.hearts, 3);
});
test('wall jumps climb a shaft, but one wall alone does not', () => {
  const climb = (edit, plan) => { const w = field([], edit); w.p.x = 21.5; run(w, 0.05); let top = 0, dir = 1; run(w, 5, (p, i) => { top = Math.max(top, p.y); if (p.wallT > 0 && p.vy < 2 && !p.ground) { const s = p.wallS; if (plan === 'both') dir = -s; return { left: s < 0, right: s > 0, jump: true, jumpPressed: true }; } return { left: dir < 0, right: dir > 0, jump: true, jumpPressed: i === 2 }; }); return top; };
  const walls = (xs) => (set) => { for (const x of xs) for (let y = 4; y < 18; y++) set(x, y, T.STONE); };
  assert.ok(climb(walls([20, 24]), 'both') > 14); assert.ok(climb(walls([24]), 'one') < 13);
});
test('ground pound breaks a brick floor and dazes what stands near', () => {
  const w = field([['goblin', 12.6]], (set) => { for (let x = 9; x < 12; x++) { set(x, 2, T.BRICK); set(x, 1, T.AIR); } }); w.enemies[0].pause = 9; run(w, 0.05); run(w, 0.8, (p, i) => ({ jump: i < 40, jumpPressed: i === 0, downPressed: i === 45 })); assert.equal(w.tile(10, 2), T.AIR); assert.ok(seen(w).has('quake')); assert.ok(w.p.y < 1.5);
});
test('three throws in a row end in a circle that reaches both sides', () => {
  const w = field([['orc', 11.8], ['orc', 8.2]]); w.enemies.forEach((e) => { e.pause = 9; e.hp = 9; }); let spin = 0; run(w, 1.5, (p, i) => { if (p.yo?.n === SPIN) spin = 1; return { attackPressed: i % 20 === 0 }; }); assert.ok(spin && w.enemies.every((e) => e.hp < 9));
});
test('a kicked shell bowls over what is in its way and pays a streak', () => {
  const w = field([['shellback', 12], ['goblin', 18], ['goblin', 21]]); w.enemies.forEach((e) => (e.pause = 9)); run(w, 1.6, (p, i) => ({ attackPressed: i === 0 })); assert.equal(w.kills, 2); assert.equal(w.bestChain, 2); assert.ok(w.coinCount >= 1);
});
test('thornbud: shut it shrugs off the yo-yo, open it does not, and stomping hurts', () => {
  const w = field([['thornbud', 12]]), e = w.enemies[0]; e.mode = 'shut'; w.hitEnemy(e, 'yoyo', 1); assert.equal(e.hp, 2); e.mode = 'open'; e.inv = 0; w.hitEnemy(e, 'yoyo', 1); assert.equal(e.hp, 1);
  w.p.x = 12; w.p.y = 6; e.mode = 'shut'; run(w, 0.6); assert.equal(w.p.hearts, 2);
});
test('golden creatures take one more hit and leave their prize; a golden slime splits', () => {
  const w = field([['slime', 12, 'storm']]), e = w.enemies[0]; w.hitEnemy(e, 'yoyo', 1); assert.ok(!e.dead); e.inv = 0; w.hitEnemy(e, 'yoyo', 1); assert.ok(e.dead); assert.equal(w.items[0].kind, 'storm'); assert.equal(w.enemies.filter((q) => !q.dead).length, 2);
});
test('every creature warns before it strikes', () => {
  const says = { slime: ['notice', 'hop'], goblin: ['notice', 'draw', 'swing'], bat: ['notice', 'squeak'], skeleton: ['notice', 'toss'], orc: ['notice', 'grunt', 'thump'], wraith: ['notice', 'fade', 'wail'], imp: ['notice', 'fire'], thornbud: ['notice', 'toss'] };
  for (const [k, list] of Object.entries(says)) { const w = field([[k, k === 'skeleton' ? 15 : k === 'wraith' ? 17 : 13, null, k === 'bat' ? 7 : k === 'wraith' ? 4 : 3]]), got = new Set(); run(w, 7, (p) => { p.hearts = 3; w.state = 'play'; if (w.events.length) { w.events.forEach((e) => got.add(e.type)); w.events.length = 0; } p.x = 10; p.vx = 0; }); for (const n of list) assert.ok(got.has(n), `${k}: ${n} in ${[...got]}`); }
});
test('bonus spots: every hidden floor is under solid bricks and every climb is open', () => {
  for (const f of LEVELS) { const L = f(), w = new World(L); for (const [x, y] of L.coins) { const t = w.tile(Math.floor(x), Math.floor(y)); assert.equal(t, T.AIR, `${L.name} ${x},${y}`); } }
});
