/**
 * Opponent range estimation and equity.
 *
 * "Equity against a random hand" badly overrates marginal holdings: people who
 * raise or keep calling do not hold random hands. Here every opponent gets a
 * weighted list of holdings, first from their preflop line and position, then
 * re-weighted street by street from what they did on each board. Only public
 * information (actions, positions, HUD stats) is used.
 */
const { RANKS, SUITS, GAME_STATES, ACTIONS, MIDDLE_POSITIONS } = require('../../shared/constants');
const { encodeCard, fastScore, CATEGORY } = require('../../shared/evaluator');
const { getHandNotation } = require('./ranges');
const { playFraction } = require('./handRanking');

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Every two-card combo with its place in the starting-hand ranking.
const DECK = SUITS.flatMap(suit => RANKS.map(rank => ({ rank, suit })));
const COMBOS = [];
for (let i = 0; i < DECK.length; i++) {
  for (let j = i + 1; j < DECK.length; j++) {
    COMBOS.push({
      a: encodeCard(DECK[i]),
      b: encodeCard(DECK[j]),
      top: playFraction(getHandNotation(DECK[i], DECK[j]))
    });
  }
}

// Share of hands a sound player opens from each seat, tightest first.
const OPEN_WIDTH = {
  UTG: 0.11, 'UTG+1': 0.12, 'UTG+2': 0.13, MP: 0.15, 'MP+1': 0.18,
  HJ: 0.21, CO: 0.27, BTN: 0.44, SB: 0.38, BB: 0.20
};

const FROM_BUTTON = ['CO', 'HJ', 'MP+1', 'MP', 'UTG+2', 'UTG+1', 'UTG'];

/**
 * Seat labels depend on table size, but ranges depend on how many players are
 * left to act. "UTG" six-handed is as loose a seat as MP+1 at a full table.
 */
function fullRingSeat(position, playersDealt) {
  const labels = MIDDLE_POSITIONS[playersDealt] || [];
  const index = labels.indexOf(position);
  return index === -1 ? position : FROM_BUTTON[labels.length - 1 - index];
}

function openWidth(position, playersDealt) {
  if (playersDealt === 2 && position === 'BTN') return 0.8; // heads-up button
  return OPEN_WIDTH[fullRingSeat(position, playersDealt)] ?? 0.2;
}

/** How loose a player has actually been, relative to a sound player. */
function looseness(stats) {
  if (!stats || stats.handsPlayed < 12) return 1;
  // Trust the sample more as it grows.
  const trust = Math.min(1, stats.handsPlayed / 60);
  return 1 + (clamp(stats.vpip / 25, 0.5, 2.2) - 1) * trust;
}

/**
 * Preflop range as { from, to }: the slice of the hand ranking a player
 * represents. `from` > 0 means the very top is mostly missing because they
 * would have raised it.
 */
function preflopRange(gameState, player) {
  const bb = gameState.config?.bigBlind || 2;
  const dealt = gameState.players.filter(p => p.dealtIn !== false).length;
  const loose = looseness(player.stats);
  let raises = 0;
  let range = { from: 0, to: 1 };

  for (const action of gameState.actionHistory) {
    if (action.street !== GAME_STATES.PREFLOP) break;
    if (action.playerId === player.id) {
      if (action.raise) {
        let width = [openWidth(player.position, dealt), 0.08, 0.035][Math.min(raises, 2)];
        if (action.type === ACTIONS.ALL_IN) {
          // Short shoves are wide, deep ones are not.
          const size = action.amount / bb;
          width = size <= 10 ? 0.35 : size <= 20 ? 0.2 : Math.min(width, 0.12);
        }
        range = { from: 0, to: width };
      } else if (action.type === ACTIONS.CALL || action.type === ACTIONS.ALL_IN) {
        if (raises === 0) range = { from: 0.08, to: 0.6 };
        else if (raises === 1) range = { from: 0.03, to: player.position === 'BB' ? 0.45 : 0.25 };
        else range = { from: 0.01, to: 0.11 };
      } else if (action.type === ACTIONS.CHECK) {
        range = { from: 0.1, to: 1 };
      }
    }
    if (action.raise) raises++;
  }
  return { from: range.from, to: clamp(range.to * loose, 0.03, 1) };
}

/** Flush and straight draws on an unfinished board. */
function drawInfo(cards) {
  const suitCounts = [0, 0, 0, 0];
  let mask = 0;
  for (const c of cards) {
    suitCounts[c & 3]++;
    mask |= 1 << (c >> 2);
  }
  if (mask & (1 << 14)) mask |= 2;
  let completing = 0;
  for (let r = 2; r <= 14; r++) {
    if (mask & (1 << r)) continue;
    let withCard = mask | (1 << r);
    if (r === 14) withCard |= 2;
    for (let high = 5; high <= 14; high++) {
      const run = 0b11111 << (high - 4);
      if ((withCard & run) === run) { completing++; break; }
    }
  }
  return { flushDraw: suitCounts.some(n => n === 4), straightRanks: completing };
}

// How likely a holding in the top `q` of a range is to take each action.
const LINE_WEIGHTS = {
  raise: q => (q < 0.12 ? 1 : q < 0.25 ? 0.45 : 0.08),
  bet: q => (q < 0.35 ? 1 : q < 0.6 ? 0.4 : 0.25),
  call: q => (q < 0.08 ? 0.5 : q < 0.5 ? 1 : q < 0.7 ? 0.35 : 0.06),
  check: q => (q < 0.12 ? 0.45 : 1)
};

/** Weighted combos `player` can hold, excluding the `dead` (visible) cards. */
function estimateRange(gameState, player, dead) {
  const { from, to } = preflopRange(gameState, player);
  const deadSet = new Set(dead);
  let combos = [];
  for (const combo of COMBOS) {
    if (deadSet.has(combo.a) || deadSet.has(combo.b)) continue;
    // Soft edges: ranges are not cut off at one exact hand.
    let weight = combo.top <= to ? 1 : clamp(1 - (combo.top - to) / (to * 0.25), 0, 1);
    if (combo.top < from) weight *= 0.25;
    if (weight > 0.02) combos.push({ a: combo.a, b: combo.b, weight });
  }

  const community = (gameState.communityCards || []).map(encodeCard);
  for (const [street, size] of [['flop', 3], ['turn', 4], ['river', 5]]) {
    if (community.length < size) break;
    const lines = gameState.actionHistory
      .filter(a => a.street === street && a.playerId === player.id && a.type !== ACTIONS.FOLD)
      .map((a, i) => {
        if (a.type === ACTIONS.CHECK) return 'check';
        if (!a.raise) return 'call';
        const first = gameState.actionHistory.find(x => x.street === street && x.raise);
        return first === a ? 'bet' : 'raise';
      });
    if (lines.length === 0) continue;
    combos = narrow(combos, community.slice(0, size), lines);
  }
  return combos;
}

function narrow(combos, board, lines) {
  const scored = combos.map(combo => {
    const cards = [...board, combo.a, combo.b];
    let score = fastScore(cards);
    if (board.length < 5 && score < CATEGORY * 2) {
      // A strong draw plays like a good pair until the river.
      const draw = drawInfo(cards);
      if (draw.flushDraw || draw.straightRanks >= 2) score = Math.max(score, CATEGORY * 1.85);
    }
    return { combo, score };
  }).sort((x, y) => y.score - x.score);

  const total = combos.reduce((sum, c) => sum + c.weight, 0);
  let seen = 0;
  for (let i = 0; i < scored.length;) {
    let j = i;
    let block = 0;
    while (j < scored.length && scored[j].score === scored[i].score) block += scored[j++].combo.weight;
    const q = (seen + block / 2) / total;
    seen += block;
    const factor = lines.reduce((f, line) => f * LINE_WEIGHTS[line](q), 1);
    for (; i < j; i++) scored[i].newWeight = scored[i].combo.weight * factor;
  }
  return scored
    .filter(s => s.newWeight > 0.002)
    .map(s => ({ a: s.combo.a, b: s.combo.b, weight: s.newWeight }));
}

function randomRange(dead) {
  const deadSet = new Set(dead);
  return COMBOS.filter(c => !deadSet.has(c.a) && !deadSet.has(c.b))
    .map(c => ({ a: c.a, b: c.b, weight: 1 }));
}

function makeSampler(combos) {
  const cumulative = new Float64Array(combos.length);
  let total = 0;
  combos.forEach((c, i) => { total += c.weight; cumulative[i] = total; });
  return () => {
    const target = Math.random() * total;
    let lo = 0, hi = combos.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] <= target) lo = mid + 1; else hi = mid;
    }
    return combos[lo];
  };
}

/**
 * Share of the pot `holeCards` wins at showdown against the given ranges.
 * One opponent on the river is solved exactly; otherwise Monte Carlo.
 */
function equityVsRanges(holeCards, communityCards, ranges, iterations = 1500) {
  const hero = holeCards.map(encodeCard);
  const board = communityCards.map(encodeCard);
  const live = ranges.filter(r => r.length > 0);
  if (live.length === 0) return ranges.length ? 0.5 : 1;

  if (board.length === 5 && live.length === 1) {
    const mine = fastScore([...board, ...hero]);
    let won = 0, total = 0;
    for (const c of live[0]) {
      const theirs = fastScore([...board, c.a, c.b]);
      total += c.weight;
      if (mine > theirs) won += c.weight;
      else if (mine === theirs) won += c.weight / 2;
    }
    return won / total;
  }

  const samplers = live.map(makeSampler);
  const deck = DECK.map(encodeCard).filter(c => !hero.includes(c) && !board.includes(c));
  const used = new Uint8Array(60);
  const heroHand = [...hero, ...board, ...new Array(5 - board.length)];
  const oppHand = [0, 0, ...heroHand.slice(2)];
  let won = 0, runs = 0;

  for (let i = 0; i < iterations; i++) {
    used.fill(0);
    const holdings = [];
    for (const sample of samplers) {
      const combo = sample();
      if (used[combo.a] || used[combo.b]) break;
      used[combo.a] = used[combo.b] = 1;
      holdings.push(combo);
    }
    if (holdings.length < samplers.length) continue; // two players shared a card

    for (let k = 2 + board.length; k < 7; k++) {
      let card;
      do card = deck[(Math.random() * deck.length) | 0]; while (used[card]);
      used[card] = 1;
      heroHand[k] = oppHand[k] = card;
    }

    const mine = fastScore(heroHand);
    let tied = 1;
    for (const combo of holdings) {
      oppHand[0] = combo.a; oppHand[1] = combo.b;
      const theirs = fastScore(oppHand);
      if (theirs > mine) { tied = 0; break; }
      if (theirs === mine) tied++;
    }
    runs++;
    if (tied) won += 1 / tied;
  }
  return runs ? won / runs : 0.5;
}

/** Hero's equity against everyone still in, given how they have played. */
function equityVsField(gameState, player, { iterations = 1500, random = false } = {}) {
  const board = gameState.communityCards || [];
  const dead = [...player.holeCards, ...board].map(encodeCard);
  const ranges = gameState.players
    .filter(p => p.id !== player.id && !p.folded && p.dealtIn !== false)
    .map(p => (random ? randomRange(dead) : estimateRange(gameState, p, dead)));
  return equityVsRanges(player.holeCards, board, ranges, iterations);
}

module.exports = {
  preflopRange, estimateRange, randomRange, equityVsRanges, equityVsField,
  openWidth, fullRingSeat, looseness, drawInfo
};
