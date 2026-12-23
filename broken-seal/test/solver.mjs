// Proves every chapter can be finished under the real rules: a beam search
// plays each level with the same buttons a person has, creatures included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, STEP, T, ENEMY } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';

// Copies a running game. The level's fixed parts are shared, everything that changes is not.
const FIXED = new Set(['contents', 'jets', 'winds', 'ice']);
const deep = (v) => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(deep) : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, deep(q)])));
const clone = (w) => { const c = Object.create(World.prototype); for (const k of Object.keys(w)) c[k] = k === 'grid' ? w.grid.slice() : k === 'events' ? [] : FIXED.has(k) ? w[k] : deep(w[k]); return c; };
const MOVES = [
  { right: 1 }, { right: 1, jump: 1 }, { right: 1, attack: 1 }, {}, { left: 1 }, { jump: 1 }, { left: 1, jump: 1 }, { left: 1, attack: 1 },
];
const HOLD = 24; // steps per decision: 0.2s

function play(level, { beam = 60, maxT = 220 } = {}) {
  let set = [Object.assign(new World({ ...level, coins: [] }), { safeX: 0 })], far = 0;
  for (let t = 0; t < maxT; t += HOLD * STEP) {
    const next = new Map();
    for (const w of set) for (const m of MOVES) {
      const c = clone(w);
      for (let i = 0; i < HOLD; i++) c.step({ ...m, jumpPressed: m.jump && i === 0, attackPressed: m.attack && i === 0 });
      if (c.state === 'won') return { won: true, time: c.time, hearts: c.p.hearts };
      if (c.state !== 'play') continue;
      if (c.p.ground) c.safeX = c.p.x; // progress counts once you have landed
      const boss = c.enemies.find((e) => ENEMY[e.type].boss && !e.dead);
      let s = boss ? 1000 - boss.hp * 20 - Math.abs(boss.x - c.p.x) : c.goal.open && c.arena ? 2000 - Math.abs(c.goal.x - c.p.x) : c.safeX + 0.15 * (c.p.x - c.safeX);
      s += c.p.hearts * 3 + (c.p.ground ? 0.3 : 0);
      far = Math.max(far, c.p.x);
      const key = [Math.round(c.p.x * 2), Math.round(c.p.y * 2), Math.sign(Math.round(c.p.vy)), c.p.ride, Object.keys(c.crumbs).length, boss?.hp].join();
      if (!next.has(key) || next.get(key).s < s) next.set(key, { s, c });
    }
    set = [...next.values()].sort((a, b) => b.s - a.s).slice(0, beam).map((n) => n.c);
    if (!set.length) break;
  }
  return { won: false, far };
}

export function chapterTests(i) {
  const L = LEVELS[i]();
  test(`chapter ${i + 1} (${L.name}) can be finished without losing a life`, () => {
    let r = play(L); if (!r.won) r = play(L, { beam: 260 }); // look wider when waiting for a ride matters
    assert.ok(r.won, `stuck near x=${r.far?.toFixed(1)}`);
    console.log(`  finished in ${r.time.toFixed(1)}s with ${r.hearts} hearts`);
  });
  test(`chapter ${i + 1} has three pages, and nothing is stuck inside a block`, () => {
    assert.equal(L.pages.length, 3);
    const w = new World(L);
    for (const e of L.enemies) assert.ok(![1, 2, 3, 4].includes(w.tile(Math.floor(e.x), Math.floor(e.y + 0.1))), `${e.type} at ${e.x}`);
    for (const [x, y] of [...L.coins, ...L.pages]) assert.equal(w.tile(Math.floor(x), Math.floor(y)), T.AIR, `pickup at ${x},${y}`);
  });
  for (const [n, pg] of L.pages.entries()) test(`chapter ${i + 1}, page ${n + 1} can be reached`, () => {
    // Start a little before the page on safe ground, creatures removed, and search toward it.
    let ok = false;
    for (const back of [16, 14, 9, 6, 3, -3, -8]) {
      const w = new World({ ...L, enemies: [], coins: [], arena: null });
      const x = Math.floor(pg[0] - back); if (x < 1) continue;
      const top = L.surface(x); if (!top) continue;
      Object.assign(w.p, { x: x + 0.5, y: top });
      let set = [w];
      for (let t = 0; t < 14 && !ok; t += HOLD * STEP) {
        const next = new Map();
        for (const s of set) for (const m of MOVES) {
          const c = clone(s);
          for (let k = 0; k < HOLD; k++) c.step({ ...m, jumpPressed: m.jump && k === 0 });
          if (c.pages[n].got) { ok = true; break; }
          if (c.state !== 'play') continue;
          next.set([Math.round(c.p.x), Math.round(c.p.y), Math.sign(Math.round(c.p.vy)), Math.sign(Math.round(c.p.vx))].join(), c);
        }
        set = [...next.values()].sort((a, b) => Math.hypot(a.p.x - pg[0], a.p.y - pg[1]) - Math.hypot(b.p.x - pg[0], b.p.y - pg[1])).slice(0, 150);
      }
      if (ok) break;
    }
    assert.ok(ok, `page at ${pg}`);
  });
}
