/**
 * The strategy core shared by the coach and the AI opponents.
 *
 * `getStrategy` returns a mixed strategy (how often to fold, check, call or
 * raise), a raise size, and the numbers behind it. It approximates solver play
 * with range-based equity, pot odds, minimum defence frequency, board texture
 * and stack-to-pot ratio; it is not a solver.
 *
 * `style` bends the baseline into a personality. The default is the balanced
 * strategy the coach recommends.
 */
const { ACTIONS, GAME_STATES, RANK_VALUES } = require('../../shared/constants');
const { encodeCard, fastScore, CATEGORY } = require('../../shared/evaluator');
const { OPENING_RANGES, THREE_BET_RANGES, getHandNotation, getBBDefenseFreq } = require('./ranges');
const { topFraction, playFraction } = require('./handRanking');
const { equityVsField, openWidth, fullRingSeat, drawInfo, looseness } = require('./rangeModel');

const BALANCED = {
  width: 1,        // preflop range width; above 1 plays more hands
  callWidth: 1,    // width against a raise
  passivity: 0,    // share of preflop raises turned into calls
  aggression: 1,   // multiplies value bets and raises
  bluff: 1,        // multiplies bluffs
  stickiness: 0,   // equity points shaved off the calling requirement
  slowplay: 0.1,   // how often big hands are checked or just called
  skill: 1,        // 1 reads ranges, 0 judges a hand against random cards
  sizing: 1
};

const RANGE_SEAT = { 'UTG+1': 'UTG', 'UTG+2': 'UTG', 'MP+1': 'MP', HJ: 'CO' };
const PREMIUMS = new Set(['AA', 'KK', 'QQ', 'AKs', 'AKo']);

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
// 1 well inside a threshold, 0 well outside, linear in between.
const ramp = (value, edge, spread) => clamp((edge + spread - value) / (2 * spread), 0, 1);

function normalize(freqs) {
  const entries = Object.entries(freqs).map(([k, v]) => [k, Math.max(0, v)]).filter(([, v]) => v > 0.005);
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  return Object.fromEntries(entries.map(([k, v]) => [k, v / total]));
}

/** Everything about the decision that does not depend on strategy. */
function readSpot(gameState, player) {
  const bb = gameState.config?.bigBlind || 2;
  const opponents = gameState.players.filter(p => p.id !== player.id && !p.folded && p.dealtIn !== false);
  const behind = Math.max(0, ...opponents.map(p => p.stack + p.bet));
  const total = player.stack + player.bet;
  const effective = Math.min(total, behind);
  const owed = Math.max(0, gameState.currentBet - player.bet);
  const toCall = Math.min(owed, player.stack);
  // Chips opponents bet beyond what we can match are not winnable.
  const overbet = opponents.reduce((sum, p) => sum + Math.max(0, p.bet - total), 0);
  const pot = gameState.pot - overbet;
  const preflop = gameState.actionHistory.filter(a => a.street === GAME_STATES.PREFLOP);

  // Acting last after the flop means nobody left to act between us and the button.
  const seats = gameState.players.length ? Math.max(...gameState.players.map(p => p.seatIndex)) + 1 : 1;
  const afterButton = p => (p.seatIndex - gameState.dealerIndex - 1 + seats) % seats;
  const inPosition = opponents.every(p => afterButton(p) < afterButton(player));

  return {
    bb, opponents, total, effective, toCall, pot, inPosition,
    effectiveBB: effective / bb,
    potOdds: toCall > 0 ? toCall / (pot + toCall) : 0,
    spr: pot > 0 ? Math.min(player.stack, Math.max(0, ...opponents.map(p => p.stack))) / pot : 20,
    dealt: gameState.players.filter(p => p.dealtIn !== false).length,
    preflop,
    raises: preflop.filter(a => a.raise),
    limpers: preflop.filter(a => a.type === ACTIONS.CALL).length,
    minRaiseTo: gameState.minRaiseTo,
    canRaise: player.canRaise !== false
  };
}

/** Clamp a raise to what is legal, committing fully when little would be left. */
function legalRaise(amount, spot, gameState) {
  if (!spot.canRaise) return null;
  const unit = gameState.config?.chipUnit || 1;
  let to = Math.max(Math.round(amount / unit) * unit, spot.minRaiseTo);
  if (to >= Math.min(spot.effective, spot.total) * 0.6) to = spot.total;
  return Math.min(to, spot.total);
}

// ------------------------------------------------------------------ preflop

function preflopStrategy(gameState, player, style, iterations) {
  const spot = readSpot(gameState, player);
  const notation = getHandNotation(player.holeCards[0], player.holeCards[1]);
  const top = playFraction(notation);
  const { position } = player;
  const fullSeat = fullRingSeat(position, spot.dealt);
  const seat = RANGE_SEAT[fullSeat] || fullSeat;
  const result = { ...spot, notation, top, street: GAME_STATES.PREFLOP };
  const done = (freqs, raiseTo, situation) => {
    const size = raiseTo == null ? null : legalRaise(raiseTo, spot, gameState);
    if (size == null && freqs.raise) {
      freqs = { ...freqs, [spot.toCall ? 'call' : 'check']: (freqs.call || freqs.check || 0) + freqs.raise, raise: 0 };
    }
    return { ...result, situation, freqs: normalize(freqs), raiseTo: size };
  };

  const raiseCount = spot.raises.length;
  const free = spot.toCall === 0;

  if (raiseCount === 0) {
    const openTo = spot.bb * ((position === 'SB' ? 3 : 2.5) + spot.limpers) * style.sizing;

    if (free) {
      // Big blind with an option: raise good hands, otherwise see a free flop.
      const raise = ramp(top, 0.1 * style.width, 0.04) * (1 - style.passivity);
      return done({ raise, check: 1 - raise }, spot.bb * (4 + spot.limpers), 'option');
    }

    // Short stacks shove or fold. Widths approximate equilibrium at 10bb.
    if (spot.effectiveBB <= 12) {
      const at10 = { UTG: 0.12, MP: 0.16, CO: 0.27, BTN: 0.4, SB: 0.6 }[seat] ?? 0.16;
      const width = (spot.dealt === 2 ? 0.6 : at10) * Math.sqrt(10 / Math.max(2, spot.effectiveBB));
      const raise = ramp(topFraction(notation), Math.min(0.95, width * style.width), 0.03);
      return done({ raise, fold: 1 - raise }, spot.total, 'shove');
    }

    let play;
    if (style.width === 1 && spot.dealt > 2) {
      // The chart plus enough of the ranking to reach a sound width: late
      // position charts alone are much tighter than equilibrium play.
      const width = openWidth(position, spot.dealt);
      play = Math.max((OPENING_RANGES[seat] || OPENING_RANGES.MP)[notation] || 0, ramp(top, width, width * 0.12));
    } else {
      const width = clamp(openWidth(position, spot.dealt) * style.width, 0.04, 0.95);
      play = ramp(top, width, width * 0.15);
    }

    if (spot.limpers > 0) {
      // Isolate with the good hands, limp behind with speculative ones.
      const iso = play * ramp(top, 0.27 * style.width, 0.05) * (1 - style.passivity);
      const call = Math.max(0, play - iso);
      return done({ raise: iso, call, fold: 1 - iso - call }, openTo, 'iso');
    }
    const raise = play * (1 - style.passivity);
    return done({ raise, call: play - raise, fold: 1 - play }, openTo, 'open');
  }

  const lastRaise = spot.raises[raiseCount - 1];
  const raiser = gameState.players.find(p => p.id === lastRaise.playerId);
  result.raiser = raiser;
  const commitment = spot.toCall / Math.max(1, spot.effective);

  // Calling for a big share of the stack is an equity decision, not a chart one.
  if (commitment >= 0.28 || raiseCount >= 3) {
    const equity = equityVsField(gameState, player, { iterations });
    const random = style.skill < 1 ? equityVsField(gameState, player, { iterations: 400, random: true }) : equity;
    const perceived = equity * style.skill + random * (1 - style.skill);
    // Chips still behind make a marginal call worse than its raw price.
    const needed = spot.potOdds + (spot.effective > spot.toCall * 1.2 ? 0.04 : 0.01) - style.stickiness;
    const go = ramp(-perceived, -needed, 0.03);
    const raise = spot.canRaise && player.stack > spot.toCall
      ? go * ramp(-perceived, -0.56, 0.05) : 0;
    result.equity = equity;
    result.needed = spot.potOdds;
    return done({ raise, call: go - raise, fold: 1 - go }, spot.total, 'commit');
  }

  const deep = spot.effectiveBB;
  if (raiseCount === 1) {
    const raiserFull = raiser ? fullRingSeat(raiser.position, spot.dealt) : 'CO';
    const raiserSeat = raiserFull === 'SB' ? 'BTN' : RANGE_SEAT[raiserFull] || raiserFull;
    const chart = THREE_BET_RANGES[`vs_${raiserSeat}`] || THREE_BET_RANGES.vs_CO;
    const size = lastRaise.amount / spot.bb;
    // Bigger raises get less action.
    const price = clamp(Math.pow(2.5 / size, 0.7), 0.35, 1.25);

    // A raiser who has shown a wide range gets played back at more.
    const loose = Math.sqrt(looseness(raiser?.stats));

    const threeBetWidth = ({ UTG: 0.03, MP: 0.045, CO: 0.06, BTN: 0.095 }[raiserSeat] ?? 0.05) * loose * loose;
    let threeBet = Math.max(chart[notation] || 0, ramp(top, threeBetWidth, threeBetWidth * 0.25));
    if (style.width !== 1) {
      const width = 0.055 * loose * style.width * (raiserSeat === 'BTN' ? 1.6 : 1);
      threeBet = Math.max(threeBet * Math.min(1, style.width), ramp(top, width, width * 0.3));
    }
    threeBet *= (1 - style.passivity) * clamp(0.6 + 0.4 * style.aggression, 0.5, 1.2);

    const bySeat = { UTG: 0.12, MP: 0.15, CO: 0.2, BTN: 0.25 }[raiserSeat] ?? 0.18;
    let call;
    if (position === 'BB') {
      const width = { UTG: 0.32, MP: 0.38, CO: 0.46, BTN: 0.58 }[raiserSeat] ?? 0.4;
      call = ramp(top, width * price * loose * style.callWidth, 0.05);
      // Deep stacks add the speculative hands on the chart.
      if (deep >= 150 && size <= 3.5) call = Math.max(call, getBBDefenseFreq(notation, deep) * 0.8 * Math.min(1, style.callWidth));
    } else {
      const width = bySeat * price * loose * style.callWidth * (position === 'SB' ? 0.7 : 1);
      call = ramp(top, width, width * 0.2);
    }
    // Pairs and suited connectors get there cheaply; deep stacks add the gappers.
    const speculative = notation.length === 2 ||
      (notation[2] === 's' && RANK_VALUES[notation[0]] - RANK_VALUES[notation[1]] <= (deep >= 150 ? 2 : 1) && RANK_VALUES[notation[1]] >= 5);
    if (speculative && commitment <= (deep >= 150 ? 0.05 : 0.035)) call = Math.max(call, 0.8 * Math.min(1, style.callWidth));

    const reraise = Math.min(1, threeBet);
    call = Math.min(call, 1 - reraise);
    const to = lastRaise.amount * (spot.inPosition ? 3 : 3.8) * style.sizing;
    return done({ raise: reraise, call, fold: 1 - reraise - call }, to, 'facing-raise');
  }

  // Facing a 3-bet: continue with the top, four-bet the premiums and a few blockers.
  const invested = spot.raises.some(a => a.playerId === player.id);
  let fourBet = PREMIUMS.has(notation) ? 0.85 : notation === 'JJ' ? 0.25 : 0;
  if (notation === 'A5s' || notation === 'A4s') fourBet = 0.3 * style.bluff;
  fourBet *= (1 - style.passivity * 0.6);
  const width = (invested ? 0.11 : 0.05) * style.callWidth;
  const call = Math.min(1 - fourBet, ramp(top, width, width * 0.3));
  return done({ raise: fourBet, call, fold: 1 - fourBet - call },
    lastRaise.amount * 2.3, 'facing-3bet');
}

// ----------------------------------------------------------------- postflop

/** 0 (dry, e.g. K72 rainbow) to 1 (soaked, e.g. JT9 two-tone). */
function boardWetness(board) {
  const suits = {};
  for (const c of board) suits[c.suit] = (suits[c.suit] || 0) + 1;
  const flushy = Math.max(...Object.values(suits));
  const ranks = [...new Set(board.map(c => RANK_VALUES[c.rank]))].sort((a, b) => a - b);
  let connected = 0;
  for (let i = 1; i < ranks.length; i++) {
    const gap = ranks[i] - ranks[i - 1];
    connected += gap === 1 ? 0.25 : gap === 2 ? 0.15 : 0;
  }
  return clamp((flushy >= 3 ? 0.55 : flushy === 2 ? 0.25 : 0) + connected, 0, 1);
}

function readHand(holeCards, board) {
  const hole = holeCards.map(encodeCard);
  const community = board.map(encodeCard);
  const cards = [...hole, ...community];
  const category = Math.floor(fastScore(cards) / CATEGORY);
  if (board.length === 5) return { category, outs: 0, draw: null };

  // Only count draws the hole cards contribute to.
  const mine = drawInfo(cards);
  const shared = drawInfo(community);
  const flushDraw = category < 5 && mine.flushDraw && !shared.flushDraw;
  const straightRanks = category < 4 ? Math.max(0, mine.straightRanks - shared.straightRanks) : 0;
  const outs = (flushDraw ? 9 : 0) + (straightRanks >= 2 ? 8 : straightRanks === 1 ? 4 : 0) * (flushDraw ? 0.75 : 1);
  const draw = flushDraw && straightRanks ? 'a combo draw'
    : flushDraw ? 'a flush draw'
      : straightRanks >= 2 ? 'an open-ended straight draw'
        : straightRanks === 1 ? 'a gutshot straight draw' : null;
  return { category, outs, draw };
}

function postflopStrategy(gameState, player, style, iterations) {
  const spot = readSpot(gameState, player);
  const board = gameState.communityCards;
  const hand = readHand(player.holeCards, board);
  const wetness = boardWetness(board);
  const rivered = board.length === 5;
  const rivals = Math.max(1, spot.opponents.length);

  const equity = equityVsField(gameState, player, { iterations });
  const random = style.skill < 1
    ? equityVsField(gameState, player, { iterations: 400, random: true }) : equity;
  const perceived = equity * style.skill + random * (1 - style.skill);
  // Put multiway equity on the same scale as heads-up equity.
  const strength = Math.pow(perceived, 1 / rivals);

  const aggressor = spot.raises[spot.raises.length - 1]?.playerId === player.id;
  const strongDraw = hand.outs >= 8;
  const crowd = Math.pow(0.35, rivals - 1); // bluffing into a crowd rarely works
  const result = {
    ...spot, equity, hand, wetness, strength, aggressor, street: gameState.state
  };
  const done = (freqs, raiseTo, extra) => {
    const size = raiseTo == null ? null : legalRaise(raiseTo, spot, gameState);
    if (size == null && freqs.raise) {
      const instead = spot.toCall ? 'call' : 'check';
      freqs = { ...freqs, [instead]: (freqs[instead] || 0) + freqs.raise, raise: 0 };
    }
    return { ...result, ...extra, freqs: normalize(freqs), raiseTo: size };
  };

  if (spot.toCall === 0) {
    let bet, bluffing = false, size;
    if (strength >= 0.64) {
      bet = (strength >= 0.8 ? 0.95 : 0.75) * clamp(style.aggression, 0.3, 1.25);
      if (strength >= 0.88) bet = Math.min(bet, 1 - style.slowplay * (wetness > 0.5 ? 0.5 : 1));
      size = rivered ? (strength >= 0.85 ? 0.8 : 0.5) : 0.4 + wetness * 0.35;
    } else if (strength >= 0.5) {
      // Middling hands mostly keep the pot small.
      bet = (aggressor && spot.inPosition && !rivered ? 0.4 : 0.2) * style.aggression;
      size = 0.33;
    } else {
      bluffing = true;
      if (strongDraw) bet = 0.55 * Math.max(crowd, 0.4);
      else if (rivered) {
        // Bluff mostly with hands that cannot win a showdown.
        bet = (strength < 0.25 ? 0.35 : 0.08) * (spot.inPosition ? 1 : 0.7) * crowd;
      } else if (aggressor && board.length === 3) bet = (0.55 - 0.35 * wetness) * crowd;
      else bet = (spot.inPosition ? 0.2 : 0.1) * crowd;
      bet *= style.bluff;
      size = rivered ? 0.75 : strongDraw ? 0.6 : 0.33 + wetness * 0.3;
    }
    bet = clamp(bet, 0, 1);
    return done({ raise: bet, check: 1 - bet }, spot.pot * size * style.sizing, { bluffing });
  }

  // Facing a bet. Pot odds set the price; draws add implied odds, while weak
  // hands out of position do not get to realise all of their equity.
  const drawBonus = rivered || hand.outs < 4 ? 0 : clamp((spot.spr - 0.5) * 0.02, 0, 0.07) * (hand.outs / 9);
  const positionTax = rivered || spot.spr < 0.5 ? 0 : spot.inPosition ? 0.01 : 0.03;
  const needed = spot.potOdds + positionTax - drawBonus - style.stickiness;
  const defend = ramp(-perceived, -needed, 0.035);
  const potBeforeBet = Math.max(0, spot.pot - spot.toCall);

  let raise = 0, bluffing = false;
  if (strength >= 0.8) raise = 0.8 * (1 - style.slowplay) * clamp(style.aggression, 0.2, 1.25);
  else if (strength >= 0.7) raise = 0.25 * style.aggression;
  else if (strongDraw && !rivered && spot.spr > 1) { raise = 0.22 * style.bluff * crowd; bluffing = true; }
  else if (defend < 0.5 && spot.spr > 1.5) { raise = 0.05 * style.bluff * crowd; bluffing = true; }
  // With little behind, a hand good enough to call is good enough to shove.
  if (spot.spr < 0.6 && strength >= 0.55) raise = Math.max(raise, 0.6);
  if (player.stack <= spot.toCall || !spot.canRaise) raise = 0;
  raise = clamp(raise, 0, 1);

  const call = defend * (1 - raise);
  return done(
    { raise, call, fold: 1 - raise - call },
    gameState.currentBet + (spot.pot + spot.toCall) * 0.75 * style.sizing,
    {
      bluffing, needed: spot.potOdds, drawBonus,
      mdf: potBeforeBet / (potBeforeBet + spot.toCall),
      // Chips gained on average by calling and seeing a showdown, versus folding.
      evCall: equity * (spot.pot + spot.toCall) - spot.toCall
    }
  );
}

function getStrategy(gameState, playerId, { style = {}, iterations = 1500 } = {}) {
  const player = gameState.players.find(p => p.id === playerId);
  if (player?.holeCards?.length !== 2) return null;
  const full = { ...BALANCED, ...style };
  if (gameState.state === GAME_STATES.PREFLOP) return preflopStrategy(gameState, player, full, iterations);
  if ([GAME_STATES.FLOP, GAME_STATES.TURN, GAME_STATES.RIVER].includes(gameState.state)) {
    return postflopStrategy(gameState, player, full, iterations);
  }
  return null;
}

module.exports = { getStrategy, readHand, boardWetness, BALANCED };
