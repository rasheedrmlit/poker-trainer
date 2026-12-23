const test = require('node:test');
const assert = require('node:assert/strict');
const { Deck, stringToCard } = require('../shared/deck');
const { evaluateHand, compareHandValues, encodeCard, fastScore } = require('../shared/evaluator');

const cards = str => str.split(' ').map(stringToCard);

test('the fast evaluator orders hands exactly like the reference one', () => {
  const deck = new Deck();
  for (let i = 0; i < 4000; i++) {
    deck.reset();
    const board = deck.deal(5), a = deck.deal(2), b = deck.deal(2);
    const slow = Math.sign(compareHandValues(evaluateHand(a, board), evaluateHand(b, board)));
    const fast = Math.sign(fastScore([...a, ...board].map(encodeCard)) - fastScore([...b, ...board].map(encodeCard)));
    assert.equal(fast, slow, JSON.stringify({ board, a, b }));
  }
});

test('awkward hands', () => {
  const score = str => fastScore(cards(str).map(encodeCard));
  assert.ok(score('Ah 2d 3c 4s 5h 9d Kc') < score('2d 3c 4s 5h 6h 9d Kc'), 'the wheel is the lowest straight');
  assert.ok(score('Kh Kd Kc 2s 2h 2d 9c') > score('Qh Qd Qc As Ah Jd 9c'), 'two sets make a full house by the top set');
  assert.equal(score('Ah Ad Kh Kd Qh Qd 2c'), score('Ah Ad Kh Kd Qh Qd 3c'), 'a third pair only supplies the kicker');
  assert.ok(score('2h 3h 4h 5h 6h As Ad') > score('As Ad Ac Ah Kh Qd Jd'), 'straight flush beats quads');
});
