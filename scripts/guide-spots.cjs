/** Turns a practice hand from the strategy guide into a game state, and asks the coach about it. */
const { getStrategy } = require('../server/gto/strategy');
const { POSITIONS } = require('../shared/constants');
const { stringToCard } = require('../shared/deck');

const cards = text => (text ? text.split(' ').map(stringToCard) : []);
const STREETS = { 0: 'preflop', 3: 'flop', 4: 'turn', 5: 'river' };

/**
 * A spot is { hero, villain, hole, board, pot, bet, stack, raiser, line }, in $1/$2 dollars.
 * `pot` includes the bet; `stack` is what each player had when this street began;
 * `raiser` is who raised before the flop; `line` lists the villain's or hero's earlier bets.
 */
function toState(spot) {
  const board = cards(spot.board);
  const street = STREETS[board.length];
  const pre = street === 'preflop';
  const bet = spot.bet || 0;
  const stack = spot.stack || 200;
  const live = [spot.hero, spot.villain].filter(Boolean);
  const order = [...POSITIONS.slice(3), 'BTN', 'SB', 'BB'];
  const heroTurn = order.indexOf(spot.hero);
  const players = POSITIONS.map((position, seatIndex) => {
    const blind = pre ? { SB: 1, BB: 2 }[position] || 0 : 0;
    const put = position === spot.villain && bet ? bet : blind;
    return {
      id: position, name: position, position, seatIndex, dealtIn: true, holeCards: [],
      bet: put, stack: stack - put,
      folded: !live.includes(position) && (!pre || order.indexOf(position) < heroTurn)
    };
  });
  players.find(p => p.position === spot.hero).holeCards = cards(spot.hole);

  const history = [];
  if (!pre || spot.villain) history.push({ street: 'preflop', type: 'raise', raise: true, amount: 5, playerId: spot.raiser });
  if (!pre) history.push({ street: 'preflop', type: 'call', amount: 5, playerId: live.find(p => p !== spot.raiser) });
  for (const [on, who, type] of spot.line || []) {
    history.push({ street: on, type, raise: type === 'bet' || type === 'raise', playerId: spot[who] });
  }
  if (!pre && bet) history.push({ street, type: 'bet', raise: true, amount: bet, playerId: spot.villain });
  return {
    state: street, handNumber: 1, currentPlayerId: spot.hero, dealerIndex: 0, players, communityCards: board,
    config: { smallBlind: 1, bigBlind: 2, chipUnit: 1 }, actionHistory: history,
    currentBet: bet || (pre ? 2 : 0), minRaiseTo: bet ? bet * 2 : pre ? 4 : 2,
    pot: spot.pot ?? players.reduce((sum, p) => sum + p.bet, 0)
  };
}

const ask = (spot, iterations = 6000) => getStrategy(toState(spot), spot.hero, { iterations });

module.exports = { ask };
