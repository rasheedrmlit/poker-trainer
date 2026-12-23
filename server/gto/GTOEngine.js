const { getStrategy } = require('./strategy');
const { ACTIONS, GAME_STATES } = require('../../shared/constants');

const PAIR_NAMES = {
  AA: 'Pocket Aces', KK: 'Pocket Kings', QQ: 'Pocket Queens', JJ: 'Pocket Jacks', TT: 'Pocket Tens',
  99: 'Pocket Nines', 88: 'Pocket Eights', 77: 'Pocket Sevens', 66: 'Pocket Sixes', 55: 'Pocket Fives',
  44: 'Pocket Fours', 33: 'Pocket Threes', 22: 'Pocket Twos'
};
const RANK_NAMES = {
  A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten', 9: 'Nine', 8: 'Eight',
  7: 'Seven', 6: 'Six', 5: 'Five', 4: 'Four', 3: 'Three', 2: 'Two'
};
const POSITION_NAMES = {
  BTN: 'the Button', SB: 'the Small Blind', BB: 'the Big Blind', UTG: 'Under the Gun',
  'UTG+1': 'UTG+1', 'UTG+2': 'UTG+2', MP: 'Middle Position', 'MP+1': 'MP+1', HJ: 'the Hijack', CO: 'the Cutoff'
};
const STREET_PHRASES = { flop: 'on the flop', turn: 'on the turn', river: 'on the river' };

function describeHand(notation) {
  if (PAIR_NAMES[notation]) return PAIR_NAMES[notation];
  return `${RANK_NAMES[notation[0]]}-${RANK_NAMES[notation[1]]} ${notation[2] === 's' ? 'suited' : 'offsuit'}`;
}

function describePosition(position) {
  return POSITION_NAMES[position] || position;
}

function describeMadeHand(category) {
  return ['no pair yet', 'one pair', 'two pair', 'three of a kind', 'a straight', 'a flush',
    'a full house', 'four of a kind', 'a straight flush'][category];
}

const money = n => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
const percent = n => Math.round(n * 100);

// How far below the best option's frequency an action may sit before it stops
// being part of the mix and starts being a mistake.
const QUALITY_CUTOFFS = [['optimal', 0.6], ['acceptable', 0.2], ['suboptimal', 0.05]];

class GTOEngine {
  getRecommendation(gameState, playerId) {
    const strategy = getStrategy(gameState, playerId, { iterations: 4000 });
    if (!strategy) return null;

    const unbet = strategy.street !== GAME_STATES.PREFLOP && gameState.currentBet === 0;
    const freqs = {};
    for (const [move, freq] of Object.entries(strategy.freqs)) {
      freqs[move === 'raise' && unbet ? ACTIONS.BET : move] = freq;
    }
    const [action, share] = Object.entries(freqs).sort((a, b) => b[1] - a[1])[0];
    const player = gameState.players.find(p => p.id === playerId);

    const recommendation = {
      action,
      frequencies: Object.fromEntries(Object.entries(freqs).map(([k, v]) => [k, +v.toFixed(2)])),
      confidence: share >= 0.8 ? 'high' : share >= 0.6 ? 'medium' : 'low',
      street: strategy.street,
      potOdds: strategy.potOdds,
      potOddsPct: percent(strategy.potOdds),
      spr: strategy.spr
    };
    if (action === ACTIONS.RAISE || action === ACTIONS.BET) {
      recommendation.suggestedAmount = strategy.raiseTo;
      recommendation.isAllIn = strategy.raiseTo >= player.stack + player.bet;
    }
    if (strategy.equity != null) {
      recommendation.equity = strategy.equity;
      recommendation.handStrengthPct = percent(strategy.equity);
    }
    if (strategy.evCall != null) recommendation.ev = +strategy.evCall.toFixed(2);

    Object.assign(recommendation, strategy.street === GAME_STATES.PREFLOP
      ? this.explainPreflop(action, strategy, recommendation, player)
      : this.explainPostflop(action, strategy, recommendation));
    return recommendation;
  }

  mathBreakdown(s) {
    if (!s.toCall || s.equity == null) return null;
    const need = percent(s.potOdds);
    const have = percent(s.equity);
    const ev = s.equity * (s.pot + s.toCall) - s.toCall;
    return `Calling costs ${money(s.toCall)} to win a final pot of ${money(s.pot + s.toCall)}, so you need ${need}% equity. ` +
      `Against the hands they are likely to hold you have about ${have}%. ` +
      `A call ${ev >= 0 ? 'gains' : 'loses'} roughly ${money(Math.abs(Math.round(ev * 10) / 10))} on average if the hand checks down from here.`;
  }

  explainPreflop(action, s, rec, player) {
    const hand = describeHand(s.notation);
    const seat = describePosition(player.position);
    const raiser = s.raiser ? `${s.raiser.name} (${describePosition(s.raiser.position)})` : 'your opponent';
    const topPct = Math.max(1, percent(s.top));
    const size = rec.isAllIn ? 'all-in' : `to ${money(s.raiseTo ?? 0)}`;
    const base = {
      handNotation: s.notation,
      handName: hand,
      positionExplained: seat,
      mathBreakdown: this.mathBreakdown(s)
    };
    const explain = (plainAction, reasoning, whyItMatters) => ({ ...base, plainAction, reasoning, whyItMatters });

    if (action === ACTIONS.CHECK) {
      return explain('Check and see a free flop.',
        `Nobody raised and you already have the big blind in. ${hand} is not strong enough to raise, but there is never a reason to fold for free.`,
        'Your option in the big blind costs nothing. Save raises here for hands that want a bigger pot.');
    }

    if (s.situation === 'commit') {
      if (action === ACTIONS.FOLD) {
        return explain('Fold. The price is too high for this hand.',
          `${raiser} is asking for a big part of your stack. ${hand} has about ${rec.handStrengthPct}% equity against the hands that do this, and you need ${rec.potOddsPct}%.`,
          'When most of your stack is at stake, compare equity with pot odds instead of asking whether the hand looks pretty.');
      }
      return explain(action === ACTIONS.CALL ? 'Call. You have the equity.' : 'Get it all in.',
        `${hand} has about ${rec.handStrengthPct}% equity against the range ${raiser} is representing, and you only need ${rec.potOddsPct}% to continue.`,
        'Once a large share of your stack is going in, a hand with enough equity should not be folded out of fear of the few hands that beat it.');
    }

    if (action === ACTIONS.FOLD) {
      const reason = s.situation === 'facing-raise'
        ? `${raiser} raised. ${hand} does too poorly against that range to continue from ${seat}.`
        : s.situation === 'facing-3bet'
          ? `There has been a raise and a re-raise. That line is mostly big pairs and big aces, and ${hand} is well behind it.`
          : `${hand} is around the top ${topPct}% of starting hands, which is outside a profitable range from ${seat}.`;
      return explain('Fold and wait for a better spot.', reason,
        'Most hands should be folded before the flop. Every weak hand you skip saves the difficult, expensive decisions that would have followed.');
    }

    if (action === ACTIONS.CALL) {
      if (s.situation === 'iso' || s.situation === 'open') {
        return explain('Call and see a cheap flop.',
          `Others have already limped in. ${hand} plays well in a multiway pot but is not strong enough to raise for value.`,
          'Hands that can make straights, flushes and sets like cheap flops with several opponents to pay them off.');
      }
      return explain('Call and see the flop.',
        `${raiser} raised. ${hand} is strong enough to continue, but a re-raise would mostly fold out worse hands and get action from better ones.`,
        s.inPosition
          ? 'You will act last after the flop, which makes calling more attractive: you see what they do before you decide.'
          : 'You will act first after the flop, so be ready to give up when the board misses you.');
    }

    if (s.situation === 'facing-raise') {
      return explain(`Re-raise ${size}.`,
        `${raiser} raised, and ${hand} is strong enough to 3-bet. ${s.inPosition ? 'About three times their raise' : 'Go a little bigger than three times their raise because you will be out of position'}.`,
        'A 3-bet builds the pot with your best hands, and often wins it immediately. Mixing in a few suited aces as bluffs keeps you from being predictable.');
    }
    if (s.situation === 'facing-3bet') {
      return explain(`Raise again ${size}.`,
        `Even after a re-raise, ${hand} belongs in the small group of hands that want more money in.`,
        'Against a re-raise you continue with few hands, but the best ones should keep raising while worse hands can still pay.');
    }
    if (s.situation === 'shove') {
      return explain('Move all-in.',
        `With about ${Math.round(s.effectiveBB)} big blinds there is no room to raise and then fold. ${hand} is good enough to shove from ${seat}.`,
        'Short-stacked, shoving uses the chance that everyone folds and avoids awkward decisions after the flop.');
    }
    const deep = s.effectiveBB >= 150
      ? ` At ${Math.round(s.effectiveBB)} big blinds deep, pairs and suited connectors gain value because you can win a very big pot when they hit.` : '';
    return explain(`Raise ${size}.`,
      `${hand} is a profitable raise from ${seat}.${s.limpers ? ' Go bigger than usual to charge the players who limped in.' : ''}${deep}`,
      'Raising instead of limping gives you two ways to win: everyone folds now, or you play a bigger pot with the initiative.');
  }

  explainPostflop(action, s, rec) {
    const where = STREET_PHRASES[s.street];
    const made = describeMadeHand(s.hand.category);
    const holding = s.hand.draw ? `${made} and ${s.hand.draw}` : made;
    const rivals = s.opponents.length;
    const field = rivals === 1 ? 'the hands your opponent is likely to hold' : `the ${rivals} opponents still in`;
    const equityLine = `You have ${holding} ${where}, worth about ${rec.handStrengthPct}% equity against ${field}.`;
    const texture = s.wetness >= 0.5 ? 'wet' : s.wetness <= 0.2 ? 'dry' : 'semi-connected';
    const base = {
      strengthCategory: this.strengthCategory(s.strength),
      mathBreakdown: this.mathBreakdown(s),
      streetExplained: where
    };
    const explain = (plainAction, reasoning, whyItMatters) => ({ ...base, plainAction, reasoning, whyItMatters });

    if (action === ACTIONS.BET) {
      const fraction = percent(s.raiseTo / s.pot);
      const size = rec.isAllIn ? 'all-in' : `${money(s.raiseTo)}, about ${fraction}% of the pot`;
      if (s.bluffing) {
        return explain(`Bet ${size}, as a ${s.hand.draw ? 'semi-bluff' : 'bluff'}.`,
          `${equityLine} ${s.hand.draw
            ? 'Betting can win the pot now, and you still have outs when you get called.'
            : `You ${s.aggressor ? 'raised before the flop and the' : 'can represent a strong hand, and the'} ${texture} board gives them plenty to fold.`}`,
          `A bluff of this size only has to work about ${percent(s.raiseTo / (s.raiseTo + s.pot))}% of the time to break even.`);
      }
      return explain(`Bet ${size}.`,
        `${equityLine} ${s.strength >= 0.64 ? 'That is ahead of what will call, so bet for value.' : 'A small bet keeps the initiative and gets called by worse.'} The board is ${texture}, which favours a ${s.wetness >= 0.5 ? 'larger size to charge draws' : 'smaller size that worse hands can call'}.`,
        'Value comes from worse hands calling. Checking strong hands gives free cards and leaves money behind.');
    }

    if (action === ACTIONS.CHECK) {
      return explain('Check.',
        `${equityLine} ${s.strength >= 0.5
          ? 'That is decent but not strong enough to build a pot: better hands call and worse ones fold.'
          : 'Betting would mostly be called by hands that beat you.'}`,
        s.strength >= 0.5
          ? 'Checking medium-strength hands keeps the pot small and lets opponents bluff.'
          : 'Giving up cheaply with weak hands is a skill. Save bluffs for spots with a draw or a believable story.');
    }

    if (action === ACTIONS.CALL) {
      return explain(rec.confidence === 'low' ? 'Call, but it is close.' : 'Call.',
        `${equityLine} You are paying ${money(s.toCall)} to win ${money(s.pot)}, which needs ${rec.potOddsPct}%.${s.drawBonus > 0.01 ? ' When your draw comes in you can win more on later streets, which makes the call better than the raw price.' : ''}`,
        `Against this bet size you need to continue with roughly the best ${percent(s.mdf)}% of your hands, or opponents can profit by betting anything.`);
    }

    if (action === ACTIONS.RAISE) {
      const size = rec.isAllIn ? 'all-in' : `to ${money(s.raiseTo)}`;
      return explain(`Raise ${size}.`,
        `${equityLine} ${s.bluffing ? 'Raising can win the pot now, with outs if it does not.' : 'You are well ahead of the hands that bet here, so get more money in.'}`,
        'When an opponent bets into your strong hand they often have something they are willing to pay with. Just calling lets them off cheaply.');
    }

    return explain('Fold.',
      `${equityLine} Calling ${money(s.toCall)} needs ${rec.potOddsPct}%, and you do not have it.`,
      'Your hand may beat a random one, but this opponent is not betting random hands. Measure yourself against the range they are showing.');
  }

  strengthCategory(strength) {
    if (strength >= 0.8) return { label: 'very strong', detail: 'You beat nearly everything they are likely to hold.' };
    if (strength >= 0.64) return { label: 'strong', detail: 'You are ahead of most hands that will continue.' };
    if (strength >= 0.5) return { label: 'decent', detail: 'You are ahead slightly more often than not, so keep the pot under control.' };
    if (strength >= 0.35) return { label: 'marginal', detail: 'You are behind more often than not. Look for a cheap showdown.' };
    return { label: 'weak', detail: 'You are well behind the hands they are likely to hold.' };
  }

  /** Grade a play by how often the balanced strategy would make it. */
  analyzeAction(action, recommendation, gameState, playerId) {
    if (!recommendation) return null;
    const played = this.normalizeAction(action, recommendation, gameState, playerId);
    const { frequencies } = recommendation;
    const best = Math.max(...Object.values(frequencies));
    const relative = (frequencies[played] || 0) / best;
    const quality = QUALITY_CUTOFFS.find(([, cutoff]) => relative >= cutoff)?.[0] || 'mistake';

    const verb = { fold: 'Folding', check: 'Checking', call: 'Calling', bet: 'Betting', raise: 'Raising' }[played] || 'That';
    let feedback;
    if (played === recommendation.action) feedback = `${verb} is the best play here.`;
    else if (quality === 'optimal') feedback = `${verb} is fine. This spot is close enough to play more than one way.`;
    else if (quality === 'acceptable') feedback = `${verb} is part of a balanced mix, but another line is better more often. ${recommendation.plainAction}`;
    else if (quality === 'suboptimal') feedback = `${verb} is rarely right here. ${recommendation.plainAction}`;
    else feedback = `${verb} is a mistake here. ${recommendation.plainAction}`;

    let sizing = null;
    const target = recommendation.suggestedAmount;
    if ((played === ACTIONS.BET || played === ACTIONS.RAISE) && played === recommendation.action && target) {
      const amount = this.amountOf(action, gameState, playerId);
      if (amount > target * 2) sizing = `Your size was large: about ${money(target)} does the same job for less risk.`;
      else if (amount < target * 0.5) sizing = `Your size was small: about ${money(target)} gets more value and gives worse odds to draws.`;
    }

    return {
      quality: sizing && quality === 'optimal' ? 'acceptable' : quality,
      feedback: sizing ? `Right idea. ${sizing}` : feedback,
      detailedFeedback: `${recommendation.reasoning} ${recommendation.whyItMatters}`,
      gtoAction: recommendation.action,
      playerAction: played,
      frequencies,
      confidence: recommendation.confidence,
      mathBreakdown: recommendation.mathBreakdown
    };
  }

  amountOf(action, gameState, playerId) {
    const player = gameState.players.find(p => p.id === playerId);
    return action.type === ACTIONS.ALL_IN ? player.stack + player.bet : Number(action.amount);
  }

  /** Express a bet, raise or all-in in the same terms as the recommendation. */
  normalizeAction(action, recommendation, gameState, playerId) {
    if (![ACTIONS.BET, ACTIONS.RAISE, ACTIONS.ALL_IN].includes(action.type)) return action.type;
    if (this.amountOf(action, gameState, playerId) <= gameState.currentBet) return ACTIONS.CALL;
    return gameState.currentBet === 0 ? ACTIONS.BET : ACTIONS.RAISE;
  }
}

module.exports = GTOEngine;
