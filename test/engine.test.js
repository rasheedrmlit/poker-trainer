const test = require('node:test');
const assert = require('node:assert/strict');
const GameEngine = require('../server/game/GameEngine');
const { stringToCard } = require('../shared/deck');

/** Seat players with given stacks; after dealing, the button is seat 1. */
function table(stacks, config) {
  const engine = new GameEngine('t', config);
  stacks.forEach((stack, i) => {
    engine.addPlayer(`p${i}`, `P${i}`);
    engine.players.get(`p${i}`).stack = stack;
  });
  return engine;
}
const chips = e => e.getSeatedPlayers().reduce((sum, p) => sum + p.stack, 0) + e.pot;
const act = (e, type, amount) => {
  const result = e.processAction(e.getCurrentPlayer().id, { type, amount });
  assert.ok(result.success, result.error);
  return result;
};
function rig(engine, hands, board) {
  for (const [id, hand] of Object.entries(hands)) engine.players.get(id).holeCards = hand.split(' ').map(stringToCard);
  engine.deck.cards = [...board.split(' ').map(stringToCard), ...engine.deck.cards];
}

test('chips are conserved through thousands of random hands', () => {
  for (const config of [{}, { smallBlind: 0.5, bigBlind: 1 }]) {
    const e = table([200, 37, 3, 1, 512, 90], config);
    for (let h = 0; h < 3000; h++) {
      const broke = e.getSeatedPlayers().filter(p => p.stack <= 0).length;
      const before = chips(e) + broke * e.config.startingStack;
      assert.ok(e.startHand());
      let steps = 0;
      while (e.isHandInProgress()) {
        assert.ok(++steps < 300, 'hand did not finish');
        const player = e.getCurrentPlayer();
        assert.ok(player, 'nobody to act');
        const options = e.getValidActions(player.id);
        const o = options[Math.floor(Math.random() * options.length)];
        act(e, o.type, o.min ? o.min + Math.random() * (o.max - o.min) : o.amount);
      }
      assert.equal(chips(e), before);
      assert.equal(e.getSeatedPlayers().reduce((s, p) => s + p.stack - p.startStack, 0), 0);
    }
  }
});

test('side pots pay the right players and uncalled chips are returned', () => {
  const e = table([300, 100, 50]);
  e.startHand(); // button p1, small blind p2, big blind p0
  rig(e, { p2: 'Ah Ad', p1: 'Kh Kd', p0: 'Qh Qd' }, '2c 3d 7s 9c Jh');
  act(e, 'allin'); // p1: 100
  act(e, 'allin'); // p2: 50
  const { winners } = act(e, 'allin'); // p0 covers
  assert.deepEqual(winners.map(w => [w.playerId, w.amount]), [['p2', 150], ['p1', 100]]);
  assert.equal(e.players.get('p0').stack, 200);
});

test('a covering loser is not reported as a winner', () => {
  const e = table([300, 100]);
  e.startHand();
  rig(e, { p0: '2h 7d', p1: 'Ah Ad' }, '3c 4d 9s Jc Kh');
  act(e, 'allin');
  const { winners } = act(e, 'allin');
  assert.deepEqual(winners.map(w => w.playerId), ['p1']);
});

test('the board runs out when only one player still has chips', () => {
  const e = table([200, 60]);
  e.startHand();
  act(e, 'allin');
  const result = act(e, 'call');
  assert.ok(result.handComplete && result.showdown);
  assert.equal(e.communityCards.length, 5);
});

test('blinds that put everyone all-in still finish the hand', () => {
  const e = table([1, 1]);
  const total = chips(e);
  e.startHand();
  assert.equal(e.state, 'hand_complete');
  assert.ok(e.lastResult.handComplete);
  assert.equal(chips(e), total);
});

test('a short all-in does not reopen the betting', () => {
  const e = table([200, 200, 26]);
  e.startHand(); // button p1 opens, small blind p2 is short
  act(e, 'raise', 20);
  act(e, 'allin'); // p2 to 26, a raise of 6 where 18 is needed
  act(e, 'call');  // p0
  assert.equal(e.getCurrentPlayer().id, 'p1');
  assert.deepEqual(e.getValidActions('p1').map(a => a.type), ['fold', 'call']);
  assert.equal(e.processAction('p1', { type: 'raise', amount: 80 }).success, false);
});

test('malformed actions are refused without changing anything', () => {
  const e = table([200, 200]);
  e.startHand();
  const { id } = e.getCurrentPlayer();
  for (const bad of [undefined, null, {}, { type: 'raise' }, { type: 'raise', amount: 'x' }, { type: 'raise', amount: -50 },
    { type: 'raise', amount: NaN }, { type: 'raise', amount: 1e9 }, { type: 'check' }]) {
    assert.equal(e.processAction(id, bad).success, false);
  }
  assert.equal(e.pot, 3);
  assert.equal(e.getCurrentPlayer().id, id);
});

test('hostile config is clamped', () => {
  const { config, seats } = new GameEngine('t', { maxPlayers: 1e9, bigBlind: -4, smallBlind: 'x', startingStack: Infinity });
  assert.equal(seats.length, 10);
  assert.ok(config.bigBlind > 0 && config.smallBlind > 0 && Number.isFinite(config.startingStack));
});

test('someone joining mid-hand waits for the next deal', () => {
  const e = table([200, 200, 200]);
  e.startHand();
  e.addPlayer('late', 'Late');
  assert.equal(e.getPlayersInHand().length, 3);
  act(e, 'fold');
  assert.ok(act(e, 'fold').handComplete);
  e.startHand();
  assert.equal(e.players.get('late').holeCards.length, 2);
});

test('leaving mid-hand folds, keeps the chips in the pot and moves play on', () => {
  const e = table([200, 200, 200]);
  e.startHand();
  const total = chips(e);
  assert.equal(e.getCurrentPlayer().id, 'p1');
  assert.ok(e.removePlayer('p1').success);
  const result = e.removePlayer('p2'); // small blind, also on turn now
  assert.ok(result.handComplete);
  assert.equal(chips(e), total);
  e.addPlayer('p3', 'P3');
  e.startHand();
  assert.deepEqual(e.getSeatedPlayers().map(p => p.id).sort(), ['p0', 'p3']);
});

test('nothing can act once a hand is complete', () => {
  const e = table([200, 200]);
  e.startHand();
  act(e, 'fold');
  assert.equal(e.getCurrentPlayer(), null);
  assert.equal(e.processAction('p0', { type: 'fold' }).success, false);
});

test('a human\'s mucked cards stay private', () => {
  const e = table([200, 200]);
  e.startHand();
  act(e, 'fold');
  const seen = (viewer, id) => e.getGameState(viewer).players.find(p => p.id === id).holeCards.length;
  assert.equal(seen('p0', 'p0'), 2);
  assert.equal(seen('p0', 'p1'), 0);
  assert.equal(e.getHandHistory('p0')[0].players.find(p => p.id === 'p1').holeCards.length, 0);
});

test('every table size has unique positions including a cutoff', () => {
  for (let n = 4; n <= 10; n++) {
    const e = table(new Array(n).fill(200));
    e.startHand();
    const labels = e.getSeatedPlayers().map(p => e.getPlayerPosition(p.seatIndex));
    assert.equal(new Set(labels).size, n, labels.join());
    assert.ok(labels.includes('CO'));
  }
});
