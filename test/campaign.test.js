const test = require('node:test');
const assert = require('node:assert/strict');
const GameEngine = require('../server/game/GameEngine');
const CampaignSession = require('../server/campaign/CampaignSession');
const campaign = require('../shared/campaign.json');
const { stringToCard } = require('../shared/deck');

const events = campaign.rooms.flatMap(room => room.events);
const total = list => list.reduce((sum, n) => sum + n, 0);

function open(eventId, setUp = s => s.begin('hero', s.event.max)) {
  const engine = new GameEngine('t', CampaignSession.config(eventId));
  engine.addPlayer('hero', 'Hero');
  let n = 0;
  const session = new CampaignSession(eventId, {
    engine,
    seat: (name, type) => {
      const id = `bot${n++}`;
      assert.notEqual(engine.addPlayer(id, name, true, type), -1, 'no room at the table');
      return engine.players.get(id);
    },
    unseat: bot => engine.removePlayer(bot.id)
  });
  setUp(session);
  return session;
}
const chipsInPlay = s => total(s.engine.getSeatedPlayers().map(p => p.stack)) + total(s.field.map(p => p.stack));

/** Everybody shoves or folds at random, which gets through the field quickly. */
function playHand(s, heroFolds = false) {
  if (!s.prepare()) return false;
  s.engine.startHand();
  for (let p = s.engine.getCurrentPlayer(); p; p = s.engine.getCurrentPlayer()) {
    const shove = !(heroFolds && p.id === 'hero') && Math.random() < 0.3;
    const check = s.engine.currentBet <= p.bet ? 'check' : 'fold';
    if (!shove || !s.engine.processAction(p.id, { type: 'allin' }).success) {
      const r = s.engine.processAction(p.id, { type: shove && s.engine.currentBet > p.bet ? 'call' : check });
      if (!r.success) s.engine.processAction(p.id, { type: check });
    }
  }
  s.afterHand();
  return true;
}

test('prizes and bounties always add up to what was paid in', () => {
  for (const e of events.filter(e => e.kind === 'tournament')) {
    assert.equal(total(e.prizes) + (e.bounty || 0) * e.entrants, e.buyIn * e.entrants, e.id);
    assert.deepEqual([...e.prizes].sort((a, b) => b - a), e.prizes, e.id);
    assert.ok(e.prizes.length < e.entrants && e.stack % campaign.chipUnit === 0, e.id);
  }
  for (const e of events.filter(e => e.kind === 'cash')) assert.ok(e.min >= e.bigBlind * 20 && e.max > e.min, e.id);
});

test('a new campaign has to earn its way into the second room, and loans can be repaid', () => {
  const [first, second] = campaign.rooms;
  assert.equal(campaign.bankroll, 1500);
  assert.equal(first.opens, 0);
  assert.ok(second.opens > campaign.bankroll);
  campaign.rooms.slice(1).forEach((room, i) => assert.ok(room.opens > campaign.rooms[i].opens, room.id));
  assert.ok(campaign.repayAt >= campaign.loan * 2);
});

test('every tournament runs to a finish without gaining or losing a chip', () => {
  for (const e of events.filter(e => e.kind === 'tournament')) {
    for (let run = 0; run < 15; run++) {
      const s = open(e.id);
      let left = e.entrants;
      while (playHand(s, run % 2 === 1)) {
        assert.equal(chipsInPlay(s), e.entrants * e.stack);
        assert.ok(s.remaining <= left);
        assert.ok(s.hands < 2000, 'never ends');
        left = s.remaining;
      }
      assert.equal(s.status, 'finished');
      assert.ok(s.place >= 1 && s.place <= e.entrants);
      assert.equal(s.place === 1, s.hero.stack > 0);
      assert.equal(s.payout, (e.prizes[s.place - 1] || 0) + s.bounties);
      assert.ok(s.bounties <= (e.bounty || 0) * e.entrants);
    }
  }
});

/** Stop just before a showdown we can arrange. */
function rigged(eventId, stacks, hands, board) {
  const s = open(eventId);
  s.field = [];
  const bots = s.bots();
  bots.slice(stacks.length - 1).forEach(b => s.leave(b));
  [s.hero, ...bots.slice(0, stacks.length - 1)].forEach((p, i) => { p.stack = stacks[i]; });
  s.prepare();
  s.engine.startHand();
  s.engine.getSeatedPlayers().forEach((p, i) => { p.holeCards = hands[i].split(' ').map(stringToCard); });
  s.engine.deck.cards = [...board.split(' ').map(stringToCard), ...s.engine.deck.cards];
  while (s.engine.getCurrentPlayer()) {
    const id = s.engine.getCurrentPlayer().id;
    if (!s.engine.processAction(id, { type: 'allin' }).success) s.engine.processAction(id, { type: 'call' });
  }
  s.afterHand();
  return s;
}

test('players knocked out together are placed by the chips they started with', () => {
  const board = '2h 7d 9c Js 3s';
  assert.equal(rigged('meridian-tournament', [1000, 2000, 5000], ['4c 5c', 'Qc Kd', 'Ah Ad'], board).place, 3);
  assert.equal(rigged('meridian-tournament', [2000, 1000, 5000], ['4c 5c', 'Qc Kd', 'Ah Ad'], board).place, 2);
});

test('a bounty goes to whoever won the chips of the player knocked out', () => {
  const board = '2h 7d 9c Js 3s';
  // Hero covers both and wins outright: two bounties, plus their own for winning.
  const all = rigged('meridian-tournament', [5000, 2000, 1000], ['Ah Ad', '4c 5c', 'Qc Kd'], board);
  assert.deepEqual([all.place, all.knockouts, all.bounties], [1, 2, 600]);
  // The short stack wins the main pot; hero wins only the side pot, so gets only that bounty.
  const side = rigged('meridian-tournament', [5000, 2000, 1000], ['Kh Ks', '4c 5c', 'Ah Ad'], board);
  assert.deepEqual([side.status, side.knockouts, side.bounties], ['playing', 1, 200]);
});

test('cash games: buying back in, topping up and cashing out', () => {
  assert.throws(() => open('backroom-cash', s => s.begin('hero', 10)));
  assert.throws(() => open('backroom-cash', s => s.begin('hero', 1e6)));
  const s = open('backroom-cash', x => x.begin('hero', 60));
  assert.ok(s.addChips(40));
  assert.deepEqual([s.hero.stack, s.invested], [100, 100]);
  assert.ok(!s.addChips(101), 'over the table maximum');
  while (s.status === 'playing') { playHand(s); assert.ok(s.hands < 5000); }
  assert.equal(s.status, 'broke');
  assert.ok(!s.prepare(), 'no hand without chips');
  assert.ok(!s.addChips(20), 'under the minimum');
  assert.ok(s.addChips(200));
  s.prepare();
  s.engine.startHand();
  assert.ok(!s.addChips(1) && !s.cashOut(), 'not in the middle of a hand');
  while (s.engine.getCurrentPlayer()) s.engine.processAction(s.engine.getCurrentPlayer().id, { type: 'fold' });
  s.afterHand();
  const { stack } = s.hero;
  assert.ok(s.cashOut());
  assert.deepEqual([s.payout, s.invested, s.status], [stack, 300, 'finished']);
  assert.ok(!s.cashOut() && !s.prepare());
});

test('a saved game carries on where it stopped, and a tampered one is refused', () => {
  for (const id of ['crown-tournament', 'riverside-cash']) {
    const s = open(id);
    for (let i = 0; i < 5 && playHand(s, true); i++);
    const save = JSON.parse(JSON.stringify(s.save()));
    const back = open(id, x => x.restore('hero', save));
    for (const key of ['invested', 'hands', 'level', 'handsAtLevel', 'bounties']) assert.equal(back[key], s[key]);
    assert.equal(back.hero.stack, s.hero.stack);
    assert.ok(playHand(back));
    for (const bad of [{ hero: 0 }, { hero: -5 }, { seated: [{ name: 'x', type: 'nobody', stack: 5 }] }, { field: 7 }, { level: 999 }]) {
      assert.throws(() => open(id, x => x.restore('hero', { ...save, ...bad })), JSON.stringify(bad));
    }
  }
  const s = open('crown-tournament');
  assert.throws(() => open('crown-tournament', x => x.restore('hero', { ...s.save(), hero: 1e6 })));
});
