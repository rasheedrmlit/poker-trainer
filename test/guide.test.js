const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { build, FILE } = require('../scripts/guide-data.cjs');
const { ask } = require('../scripts/guide-spots.cjs');
const { ORDER, PLAY_ORDER } = require('../server/gto/handRanking');
const spots = require('../client/src/guide/spots.json');

test('the guide prints the ranges the coach plays', () => {
  assert.deepEqual(JSON.parse(fs.readFileSync(FILE, 'utf8')), build(), 'run: node scripts/guide-data.cjs');
});

test('the coach agrees with every practice hand in the guide', () => {
  for (const [id, spot] of Object.entries(spots)) {
    const move = { bet: 'raise', allin: 'raise' }[spot.answer] || spot.answer;
    const share = ask(spot).freqs[move] || 0;
    assert.ok(share > 0.55, `${id}: the coach plays ${spot.answer} only ${Math.round(share * 100)}% of the time`);
    assert.ok(spot.options.includes(spot.answer), id);
  }
});

test('both starting-hand orders hold every hand once', () => {
  assert.equal(new Set(PLAY_ORDER).size, 169);
  assert.deepEqual([...PLAY_ORDER].sort(), [...ORDER].sort());
});

test('opening ranges widen towards the button and leave weak offsuit aces out early', () => {
  const { hands, open } = build();
  const raise = (seat, hand) => open.find(c => c.seat === seat).raise[hands.indexOf(hand)];
  const early = open.slice(0, -1).map(c => c.raisePct);
  assert.deepEqual(early, [...early].sort((a, b) => a - b));
  assert.equal(raise('UTG', 'ATo'), 0);
  assert.equal(raise('MP', 'A9o'), 0);
  assert.equal(raise('HJ', 'A8o'), 0);
  assert.equal(raise('CO', '54s'), 100);
});
