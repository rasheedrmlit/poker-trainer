const test = require('node:test');
const assert = require('node:assert/strict');
const GameEngine = require('../server/game/GameEngine');
const { AIEngine, AI_PROFILES } = require('../server/ai/AIEngine');
const { getStrategy } = require('../server/gto/strategy');
const { equityVsRanges, randomRange, estimateRange } = require('../server/gto/rangeModel');
const { encodeCard } = require('../shared/evaluator');
const { stringToCard } = require('../shared/deck');
const CoachingEngine = require('../server/coaching/CoachingEngine');

const cards = str => (str ? str.split(' ').map(stringToCard) : []);
const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

/** Heads-up spot: hero is the big blind (p0), villain the button (p1). */
function spot({ hole, board = '', actions = [], pot, bet = 0, stack = 180, preflopRaise = 5 }) {
  const n = cards(board).length;
  return {
    state: { 0: 'preflop', 3: 'flop', 4: 'turn', 5: 'river' }[n],
    handNumber: 1, currentPlayerId: 'p0', dealerIndex: 1,
    config: { bigBlind: 2, chipUnit: 1 },
    players: [
      { id: 'p0', name: 'Hero', seatIndex: 0, position: 'BB', stack, bet: n ? 0 : 2, holeCards: cards(hole), dealtIn: true },
      { id: 'p1', name: 'Villain', seatIndex: 1, position: 'BTN', stack: stack - bet, bet, holeCards: [], dealtIn: true }
    ],
    communityCards: cards(board), pot, currentBet: bet, minRaiseTo: Math.max(2, bet * 2),
    actionHistory: [
      { street: 'preflop', type: 'raise', raise: true, amount: preflopRaise, playerId: 'p1' },
      ...(n ? [{ street: 'preflop', type: 'call', amount: 3, playerId: 'p0' }] : []),
      ...actions
    ]
  };
}

test('equity matches known heads-up numbers', () => {
  const vsRandom = hand => equityVsRanges(cards(hand), [], [randomRange(cards(hand).map(encodeCard))], 30000);
  near(vsRandom('Ah As'), 0.852, 0.012);
  near(vsRandom('7h 2s'), 0.346, 0.015);
  const kings = [{ a: encodeCard(stringToCard('Kc')), b: encodeCard(stringToCard('Kd')), weight: 1 }];
  near(equityVsRanges(cards('Ah As'), [], [kings], 30000), 0.82, 0.015);
});

test('betting and raising narrows a range towards strong hands', () => {
  const shareOfSets = actions => {
    const state = spot({ hole: '3c 4d', board: 'Ks 8h 2d', pot: 11, actions });
    const range = estimateRange(state, state.players[1], cards('3c 4d Ks 8h 2d').map(encodeCard));
    const total = range.reduce((s, c) => s + c.weight, 0);
    return range.filter(c => c.a >> 2 === c.b >> 2 && [13, 8].includes(c.a >> 2)).reduce((s, c) => s + c.weight, 0) / total;
  };
  const raise = [{ street: 'flop', type: 'bet', raise: true, playerId: 'p0' }, { street: 'flop', type: 'raise', raise: true, playerId: 'p1' }];
  assert.ok(shareOfSets(raise) > 2 * shareOfSets([]));
});

test('sensible decisions in clear spots', () => {
  const freqs = (state, options) => getStrategy(state, 'p0', options).freqs;
  const villainBets = [{ street: 'river', type: 'bet', raise: true, amount: 40, playerId: 'p1' }];

  assert.ok(freqs(spot({ hole: 'Ah As', pot: 8, bet: 5 })).raise > 0.8, 'aces re-raise');
  assert.ok(freqs(spot({ hole: '7h 2s', pot: 8, bet: 5 })).fold > 0.9, '72o folds');
  assert.ok(freqs(spot({ hole: '8h 3s', board: 'Ks Qh 9d 4c 2s', pot: 50, bet: 40, actions: villainBets })).fold > 0.8, 'air folds the river');
  assert.ok((freqs(spot({ hole: 'Ks Kd', board: 'Kh 7h 2d 4c 9s', pot: 50, bet: 40, actions: villainBets })).fold || 0) < 0.01, 'a set never folds');
  assert.ok(freqs(spot({ hole: 'Kd Kc', board: 'Kh 7h 2d', pot: 11 })).raise > 0.6, 'a set bets');
});

test('a short stack does not fold aces, and junk does not call a deep shove', () => {
  const shove = (hole, stack) => spot({ hole, stack, pot: 203, bet: 200, preflopRaise: 200 });
  assert.ok((getStrategy(shove('Ah As', 20), 'p0').freqs.fold || 0) < 0.01);
  assert.ok(getStrategy(shove('6h 5h', 198), 'p0').freqs.fold > 0.95);
});

test('checking is always preferred to folding for free', () => {
  assert.equal(getStrategy(spot({ hole: '7h 2s', board: 'As Kd Qc', pot: 11 }), 'p0').freqs.fold, undefined);
});

test('the coach rates its own advice as the best play', () => {
  const coach = new CoachingEngine();
  const flop = spot({ hole: 'Kd Kc', board: 'Kh 7h 2d', pot: 11 });
  const { recommendation } = coach.getRealtimeSuggestion(flop, 'p0');
  assert.equal(recommendation.action, 'bet');
  // The client sends an opening bet as a raise.
  const good = coach.analyzeHandAction({ type: 'raise', amount: recommendation.suggestedAmount }, flop, 'p0', recommendation);
  assert.equal(good.quality, 'optimal');
  const bad = coach.analyzeHandAction({ type: 'fold' }, flop, 'p0', recommendation);
  assert.equal(bad.quality, 'mistake');
  assert.equal(coach.gradeHand(coach.decisions.get('p0').get(1)), 'C');
});

test('the leak report names both halves of a leak', () => {
  const coach = new CoachingEngine();
  coach.playerMistakes.set('p0', new Array(5).fill({ street: 'flop', action: 'call', gtoAction: 'fold' }));
  assert.match(coach.getLeakReport('p0').leaks[0].description, /Chasing/);
});

test('bots only make legal moves and play to their advertised style', () => {
  const HANDS = 1500;
  const engine = new GameEngine('t');
  const bots = {};
  for (const type of Object.keys(AI_PROFILES)) {
    engine.addPlayer(type, type, true, type);
    bots[type] = new AIEngine(type);
  }
  const net = Object.fromEntries(Object.keys(bots).map(k => [k, 0]));
  for (let h = 0; h < HANDS; h++) {
    for (const p of engine.players.values()) p.stack = 200;
    engine.startHand();
    while (engine.isHandInProgress()) {
      const { id } = engine.getCurrentPlayer();
      const result = engine.processAction(id, bots[id].decide(engine.getGameState(id), id));
      assert.ok(result.success, `${id}: ${result.error}`);
    }
    for (const p of engine.players.values()) net[p.id] += p.stack - 200;
  }
  for (const player of engine.players.values()) {
    const { vpip, pfr } = engine.getStats(player);
    const profile = AI_PROFILES[player.aiType];
    near(vpip, profile.vpipTarget, 5);
    near(pfr, profile.pfrTarget, 5);
  }
  assert.ok(net.calling_station < 0, 'calling everything loses money');
});
