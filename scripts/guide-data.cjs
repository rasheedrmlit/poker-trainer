/**
 * Builds the charts in the strategy guide from the coach's own strategy code,
 * so the guide and the coach never disagree. Run `node scripts/guide-data.cjs`
 * after changing server/gto; a test fails while the file is out of date.
 */
const fs = require('fs');
const path = require('path');
const { getStrategy } = require('../server/gto/strategy');
const { POSITIONS } = require('../shared/constants');

const FILE = path.join(__dirname, '../client/src/guide/ranges.json');
const RANKS = 'AKQJT98765432';
const OPEN_SEATS = ['UTG', 'UTG+1', 'UTG+2', 'MP', 'MP+1', 'HJ', 'CO', 'BTN', 'SB'];
const DEFENCES = [
  ['BTN', 'UTG'], ['BTN', 'CO'], ['SB', 'BTN'], ['BB', 'UTG'], ['BB', 'CO'], ['BB', 'BTN']
];

/** 13x13 grid, row by row: pairs on the diagonal, suited above, offsuit below. */
const HANDS = [...RANKS].flatMap((a, row) => [...RANKS].map((b, col) =>
  row === col ? a + b : row < col ? `${a}${b}s` : `${b}${a}o`));

const combos = hand => (hand.length === 2 ? 6 : hand[2] === 's' ? 4 : 12);

/** What the coach does with `hand` in `seat` at a ten-handed table, 100 big blinds deep. */
function decide(hand, seat, raiser) {
  const players = POSITIONS.map((position, seatIndex) => {
    const bet = position === 'SB' ? 1 : position === 'BB' ? 2 : 0;
    return { id: position, name: position, position, seatIndex, bet, stack: 200 - bet, holeCards: [], dealtIn: true };
  });
  const hero = players.find(p => p.position === seat);
  hero.holeCards = [{ rank: hand[0], suit: 's' }, { rank: hand[1], suit: hand[2] === 's' ? 's' : 'h' }];

  const actionHistory = [];
  let currentBet = 2;
  if (raiser) {
    const villain = players.find(p => p.position === raiser);
    villain.stack = 195;
    villain.bet = currentBet = 5;
    actionHistory.push({ street: 'preflop', type: 'raise', raise: true, amount: 5, playerId: raiser });
  }
  // Everyone else who acts before the hero has folded.
  const order = [...POSITIONS.slice(3), 'BTN', 'SB', 'BB'];
  for (const p of players) {
    p.folded = p !== hero && p.position !== raiser && order.indexOf(p.position) < order.indexOf(seat);
  }
  return getStrategy({
    state: 'preflop', handNumber: 1, currentPlayerId: hero.id, dealerIndex: 0, players, communityCards: [],
    config: { smallBlind: 1, bigBlind: 2, chipUnit: 1 }, currentBet, minRaiseTo: raiser ? 8 : 4,
    pot: players.reduce((sum, p) => sum + p.bet, 0), actionHistory
  }, hero.id).freqs;
}

function chart(seat, raiser) {
  const freqs = HANDS.map(hand => decide(hand, seat, raiser));
  const share = move => +(HANDS.reduce((sum, hand, i) => sum + combos(hand) * (freqs[i][move] || 0), 0) / 13.26).toFixed(1);
  const grid = move => freqs.map(f => Math.round((f[move] || 0) * 100));
  return raiser
    ? { seat, raiser, raisePct: share('raise'), callPct: share('call'), raise: grid('raise'), call: grid('call') }
    : { seat, raisePct: share('raise'), raise: grid('raise') };
}

const build = () => ({
  hands: HANDS,
  open: OPEN_SEATS.map(seat => chart(seat)),
  defend: DEFENCES.map(([seat, raiser]) => chart(seat, raiser))
});

module.exports = { build, FILE };

if (require.main === module) {
  const data = build();
  fs.writeFileSync(FILE, `${JSON.stringify(data)}\n`);
  for (const c of [...data.open, ...data.defend]) console.log(c.seat, c.raiser || '', c.raisePct, c.callPct ?? '');
}
