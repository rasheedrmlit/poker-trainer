const { RANK_VALUES, HAND_RANKS } = require('./constants');

function evaluateHand(holeCards, communityCards) {
  const allCards = [...holeCards, ...communityCards];
  if (allCards.length < 5) return null;

  const combos = getCombinations(allCards, 5);
  let best = null;

  for (const combo of combos) {
    const result = evaluate5Cards(combo);
    if (!best || compareHandValues(result, best) > 0) {
      best = result;
    }
  }

  return best;
}

function evaluate5Cards(cards) {
  const sorted = [...cards].sort((a, b) => RANK_VALUES[b.rank] - RANK_VALUES[a.rank]);
  const ranks = sorted.map(c => RANK_VALUES[c.rank]);
  const suits = sorted.map(c => c.suit);

  const isFlush = suits.every(s => s === suits[0]);
  const isStraight = checkStraight(ranks);
  const groups = getGroups(sorted);

  if (isFlush && isStraight) {
    const highCard = isStraight;
    if (highCard === 14) return { rank: HAND_RANKS.ROYAL_FLUSH, values: [14], cards: sorted };
    return { rank: HAND_RANKS.STRAIGHT_FLUSH, values: [highCard], cards: sorted };
  }

  if (groups.four) {
    return { rank: HAND_RANKS.FOUR_OF_A_KIND, values: [groups.four[0], groups.kickers[0]], cards: sorted };
  }

  if (groups.three && groups.pairs.length > 0) {
    return { rank: HAND_RANKS.FULL_HOUSE, values: [groups.three[0], groups.pairs[0]], cards: sorted };
  }

  if (isFlush) {
    return { rank: HAND_RANKS.FLUSH, values: ranks, cards: sorted };
  }

  if (isStraight) {
    return { rank: HAND_RANKS.STRAIGHT, values: [isStraight], cards: sorted };
  }

  if (groups.three) {
    return { rank: HAND_RANKS.THREE_OF_A_KIND, values: [groups.three[0], ...groups.kickers.slice(0, 2)], cards: sorted };
  }

  if (groups.pairs.length === 2) {
    return { rank: HAND_RANKS.TWO_PAIR, values: [...groups.pairs, groups.kickers[0]], cards: sorted };
  }

  if (groups.pairs.length === 1) {
    return { rank: HAND_RANKS.PAIR, values: [groups.pairs[0], ...groups.kickers.slice(0, 3)], cards: sorted };
  }

  return { rank: HAND_RANKS.HIGH_CARD, values: ranks, cards: sorted };
}

function checkStraight(ranks) {
  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  if (unique.length < 5) return false;

  for (let i = 0; i <= unique.length - 5; i++) {
    if (unique[i] - unique[i + 4] === 4) {
      let isConsec = true;
      for (let j = i; j < i + 4; j++) {
        if (unique[j] - unique[j + 1] !== 1) { isConsec = false; break; }
      }
      if (isConsec) return unique[i];
    }
  }

  // Check A-2-3-4-5 (wheel)
  if (unique.includes(14) && unique.includes(2) && unique.includes(3) && unique.includes(4) && unique.includes(5)) {
    return 5;
  }

  return false;
}

function getGroups(cards) {
  const counts = {};
  for (const card of cards) {
    counts[RANK_VALUES[card.rank]] = (counts[RANK_VALUES[card.rank]] || 0) + 1;
  }

  const result = { four: null, three: null, pairs: [], kickers: [] };

  const entries = Object.entries(counts)
    .map(([v, c]) => [parseInt(v), c])
    .sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  for (const [value, count] of entries) {
    if (count === 4) result.four = [value];
    else if (count === 3) result.three = [value];
    else if (count === 2) result.pairs.push(value);
    else result.kickers.push(value);
  }

  result.pairs.sort((a, b) => b - a);
  result.kickers.sort((a, b) => b - a);

  return result;
}

function compareHandValues(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.min(a.values.length, b.values.length); i++) {
    if (a.values[i] !== b.values[i]) return a.values[i] - b.values[i];
  }
  return 0;
}

function compareHands(handA, handB, community) {
  const evalA = evaluateHand(handA, community);
  const evalB = evaluateHand(handB, community);
  return compareHandValues(evalA, evalB);
}

function getCombinations(arr, k) {
  const result = [];
  function helper(start, combo) {
    if (combo.length === k) { result.push([...combo]); return; }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      helper(i + 1, combo);
      combo.pop();
    }
  }
  helper(0, []);
  return result;
}

const SUIT_INDEX = { h: 0, d: 1, c: 2, s: 3 };

/** Encode a card as rank * 4 + suit (8..59) for the fast evaluator. */
function encodeCard(card) {
  return RANK_VALUES[card.rank] * 4 + SUIT_INDEX[card.suit];
}

// Highest card of a straight contained in a rank bitmask, or 0.
function straightHigh(mask) {
  if (mask & (1 << 14)) mask |= 2; // the ace also plays low
  for (let high = 14; high >= 5; high--) {
    const run = 0b11111 << (high - 4);
    if ((mask & run) === run) return high;
  }
  return 0;
}

// Pack the `count` highest ranks in a bitmask into base-16 digits.
function packTop(mask, count) {
  let packed = 0;
  for (let r = 14; r >= 2 && count > 0; r--) {
    if (mask & (1 << r)) { packed = packed * 16 + r; count--; }
  }
  while (count-- > 0) packed *= 16;
  return packed;
}

const CATEGORY = 16 ** 5;
const rankCounts = new Int8Array(15);
const suitCounts = new Int8Array(4);
const suitMasks = new Int32Array(4);

/**
 * Score the best five-card hand among 5-7 encoded cards as one integer
 * (higher wins). Equivalent to evaluateHand + compareHandValues, but fast
 * enough for Monte Carlo work. Math.floor(score / 16**5) is the HAND_RANKS
 * category (royal flushes score as ace-high straight flushes).
 */
function fastScore(cards) {
  rankCounts.fill(0); suitCounts.fill(0); suitMasks.fill(0);
  let mask = 0;
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i] >> 2;
    const s = cards[i] & 3;
    rankCounts[r]++; suitCounts[s]++;
    suitMasks[s] |= 1 << r;
    mask |= 1 << r;
  }

  let flushMask = 0;
  for (let s = 0; s < 4; s++) if (suitCounts[s] >= 5) flushMask = suitMasks[s];
  if (flushMask) {
    const high = straightHigh(flushMask);
    if (high) return HAND_RANKS.STRAIGHT_FLUSH * CATEGORY + high;
  }

  let quad = 0, trip = 0, pair1 = 0, pair2 = 0;
  for (let r = 14; r >= 2; r--) {
    const c = rankCounts[r];
    if (c === 4) quad = r;
    else if (c === 3 && !trip) trip = r;
    else if (c >= 2) { if (!pair1) pair1 = r; else if (!pair2) pair2 = r; }
  }

  if (quad) return HAND_RANKS.FOUR_OF_A_KIND * CATEGORY + quad * 16 + packTop(mask & ~(1 << quad), 1);
  if (trip && pair1) return HAND_RANKS.FULL_HOUSE * CATEGORY + trip * 16 + pair1;
  if (flushMask) return HAND_RANKS.FLUSH * CATEGORY + packTop(flushMask, 5);
  const straight = straightHigh(mask);
  if (straight) return HAND_RANKS.STRAIGHT * CATEGORY + straight;
  if (trip) return HAND_RANKS.THREE_OF_A_KIND * CATEGORY + trip * 256 + packTop(mask & ~(1 << trip), 2);
  if (pair2) return HAND_RANKS.TWO_PAIR * CATEGORY + pair1 * 256 + pair2 * 16 + packTop(mask & ~(1 << pair1) & ~(1 << pair2), 1);
  if (pair1) return HAND_RANKS.PAIR * CATEGORY + pair1 * 4096 + packTop(mask & ~(1 << pair1), 3);
  return packTop(mask, 5);
}

module.exports = {
  evaluateHand, compareHands, compareHandValues, getCombinations,
  encodeCard, fastScore, CATEGORY
};
