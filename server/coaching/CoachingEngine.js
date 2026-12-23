const GTOEngine = require('../gto/GTOEngine');
const { GAME_STATES, HAND_RANK_NAMES } = require('../../shared/constants');
const { evaluateHand } = require('../../shared/evaluator');
const { getHandNotation } = require('../gto/ranges');

// Street names in plain English
const STREET_NAMES = {
  [GAME_STATES.PREFLOP]: 'Before the Flop',
  [GAME_STATES.FLOP]: 'On the Flop',
  [GAME_STATES.TURN]: 'On the Turn',
  [GAME_STATES.RIVER]: 'On the River'
};

const QUALITY_SCORES = { optimal: 1, acceptable: 0.75, suboptimal: 0.4, mistake: 0.1 };
const MAX_REMEMBERED = 100;

class CoachingEngine {
  constructor() {
    this.gtoEngine = new GTOEngine();
    this.playerMistakes = new Map();
    // playerId -> Map(handNumber -> graded decisions, in order)
    this.decisions = new Map();
    // Last advice per player, so a hint and the grade that follows it agree.
    this.lastAdvice = new Map();
  }

  /** Drop everything remembered about a player who has left. */
  forget(playerId) {
    this.playerMistakes.delete(playerId);
    this.decisions.delete(playerId);
    this.lastAdvice.delete(playerId);
  }

  getRealtimeSuggestion(gameState, playerId) {
    if (gameState.currentPlayerId !== playerId) return null;
    const spot = `${gameState.handNumber}:${gameState.actionHistory.length}`;
    const cached = this.lastAdvice.get(playerId);
    if (cached?.spot === spot) return cached.advice;

    const recommendation = this.gtoEngine.getRecommendation(gameState, playerId);
    if (!recommendation) return null;
    const advice = {
      recommendation,
      tip: this.getContextualTip(recommendation, gameState, playerId)
    };
    this.lastAdvice.set(playerId, { spot, advice });
    return advice;
  }

  getContextualTip(recommendation, gameState, playerId) {
    const player = gameState.players.find(p => p.id === playerId);
    const rivals = gameState.players.filter(p => p.dealtIn && !p.folded && p.id !== playerId);

    if (recommendation.street === GAME_STATES.PREFLOP) {
      if (['BTN', 'CO', 'HJ'].includes(player.position)) return 'Late position: you will act after most opponents, so you can play more hands.';
      if (['SB', 'BB'].includes(player.position)) return 'You are in the blinds and will usually act first after the flop, so marginal hands lose value.';
      return 'Many players still act behind you, so stick to stronger hands from here.';
    }
    if (rivals.length === 1) return this.describeOpponent(rivals[0]);
    return `${rivals.length} opponents are still in. Bluff less and value bet stronger hands than you would heads-up.`;
  }

  /** One exploitative note once there is a meaningful sample. */
  describeOpponent({ name, stats }) {
    if (!stats || stats.handsPlayed < 15) return `Not enough hands on ${name} yet, so play a balanced strategy.`;
    if (stats.facedBet >= 10 && stats.foldToBet >= 60) return `${name} has folded to ${stats.foldToBet}% of bets after the flop. Bluff more.`;
    if (stats.facedBet >= 10 && stats.foldToBet <= 30) return `${name} rarely folds after the flop (${stats.foldToBet}%). Skip the bluffs and bet your good hands bigger.`;
    if (stats.vpip >= 40) return `${name} plays ${stats.vpip}% of hands, so their range is wide and your good pairs go up in value.`;
    if (stats.vpip <= 14) return `${name} only plays ${stats.vpip}% of hands. Give their bets extra respect.`;
    return `${name} plays ${stats.vpip}% of hands and raises ${stats.pfr}%: a fairly solid opponent.`;
  }

  analyzeHandAction(action, gameState, playerId, recommendation) {
    const analysis = this.gtoEngine.analyzeAction(action, recommendation, gameState, playerId);
    if (!analysis) return null;

    if (!this.decisions.has(playerId)) this.decisions.set(playerId, new Map());
    const hands = this.decisions.get(playerId);
    if (!hands.has(gameState.handNumber)) hands.set(gameState.handNumber, []);
    hands.get(gameState.handNumber).push({
      action: analysis.playerAction,
      street: gameState.state,
      streetName: STREET_NAMES[gameState.state],
      quality: analysis.quality,
      score: QUALITY_SCORES[analysis.quality],
      feedback: analysis.feedback,
      reasoning: recommendation.reasoning,
      equityPct: recommendation.handStrengthPct ?? null
    });
    if (hands.size > MAX_REMEMBERED) hands.delete(hands.keys().next().value);

    if (analysis.quality === 'mistake' || analysis.quality === 'suboptimal') {
      const mistakes = this.playerMistakes.get(playerId) || [];
      mistakes.push({ street: gameState.state, action: analysis.playerAction, gtoAction: analysis.gtoAction });
      this.playerMistakes.set(playerId, mistakes.slice(-MAX_REMEMBERED));
    }
    return analysis;
  }

  getPostHandAnalysis(hand, playerId) {
    const playerData = hand?.players.find(p => p.id === playerId);
    if (!playerData) return null;

    const decisions = this.decisions.get(playerId)?.get(hand.handNumber) || [];
    const winner = hand.winners.find(w => w.playerId === playerId);
    const analysis = {
      handNumber: hand.handNumber,
      position: playerData.position,
      positionExplained: this.explainPosition(playerData.position),
      holeCards: playerData.holeCards,
      communityCards: hand.communityCards,
      result: winner?.amount || 0,
      net: playerData.net,
      isWinner: !!winner,
      potSize: hand.pot,
      actions: decisions,
      streetBreakdown: this.buildStreetBreakdown(hand, playerData, decisions),
      overallGrade: this.gradeHand(decisions),
      keyMistakes: decisions.filter(d => d.quality === 'mistake').map(d => `${d.streetName}: ${d.feedback}`),
      improvements: this.generateImprovements(decisions)
    };
    analysis.summary = this.buildHandSummary(analysis);
    return analysis;
  }

  gradeHand(decisions) {
    if (decisions.length === 0) return 'N/A';
    const average = decisions.reduce((sum, d) => sum + d.score, 0) / decisions.length;
    const grade = [['A+', 0.95], ['A', 0.85], ['B+', 0.75], ['B', 0.65], ['C', 0.5], ['D', 0.3]]
      .find(([, cutoff]) => average >= cutoff)?.[0] || 'F';
    // A clear mistake should not hide behind several easy decisions.
    const blundered = decisions.some(d => d.quality === 'mistake');
    return blundered && ['A+', 'A', 'B+'].includes(grade) ? 'B' : grade;
  }

  buildStreetBreakdown(hand, playerData, decisions) {
    const boardSize = {
      [GAME_STATES.PREFLOP]: 0, [GAME_STATES.FLOP]: 3, [GAME_STATES.TURN]: 4, [GAME_STATES.RIVER]: 5
    };
    return Object.entries(boardSize).flatMap(([street, size]) => {
      const actions = hand.actions.filter(a => a.playerId === playerData.id && a.street === street);
      if (actions.length === 0) return [];
      const board = hand.communityCards.slice(0, size);
      const equity = decisions.find(d => d.street === street)?.equityPct;
      const made = size ? HAND_RANK_NAMES[evaluateHand(playerData.holeCards, board).rank] : null;
      return [{
        street,
        streetName: STREET_NAMES[street],
        actions: actions.map(a => this.describeAction(a)),
        communityCards: board,
        handStrengthDesc: [made, equity != null ? `${equity}% equity` : null].filter(Boolean).join(', ')
      }];
    });
  }

  describeAction(action) {
    const actionNames = {
      fold: 'Folded',
      check: 'Checked',
      call: `Called $${action.amount}`,
      raise: `Raised to $${action.amount}`,
      bet: `Bet $${action.amount}`,
      allin: `${action.raise ? 'Went' : 'Called'} all-in for $${action.amount}`
    };
    return actionNames[action.type] || action.type;
  }

  explainPosition(pos) {
    const map = {
      'BTN': 'Button — best seat, acts last after the flop',
      'SB': 'Small Blind — posted a forced half-bet, acts first after the flop',
      'BB': 'Big Blind — posted a forced full bet',
      'UTG': 'Under the Gun — first to act, tightest position',
      'UTG+1': 'UTG+1 — second to act, still a very tight position',
      'UTG+2': 'UTG+2 — early position, play carefully',
      'MP': 'Middle Position — act in the middle',
      'MP+1': 'Middle Position +1 — slightly better than middle',
      'HJ': 'Hijack — one seat before the Cutoff, can start opening up',
      'CO': 'Cutoff — second-best seat, acts second-to-last'
    };
    return map[pos] || pos;
  }

  buildHandSummary(analysis) {
    const notation = getHandNotation(analysis.holeCards[0], analysis.holeCards[1]);
    const net = Math.abs(analysis.net);
    const result = analysis.net > 0 ? `You finished $${net} up.`
      : analysis.net < 0 ? `You finished $${net} down.` : 'You broke even.';

    let takeaway;
    if (analysis.actions.length === 0) takeaway = 'You had no decisions to make.';
    else if (analysis.keyMistakes.length > 0) {
      const count = analysis.keyMistakes.length;
      takeaway = count === 1 ? 'One decision stands out as a mistake; see below.' : `${count} decisions stand out as mistakes; see below.`;
    }
    else if (analysis.overallGrade.startsWith('A')) {
      takeaway = analysis.net < 0 ? 'You played it well. Good decisions still lose some hands.' : 'You played it well.';
    } else takeaway = 'Mostly reasonable, with some room to improve.';

    return `You had ${notation} in the ${analysis.position}. ${result} ${takeaway}`;
  }

  generateImprovements(decisions) {
    return decisions
      .filter(d => d.quality !== 'optimal')
      .map(d => `${d.streetName}: ${d.reasoning}`);
  }

  getLeakReport(playerId) {
    const mistakes = this.playerMistakes.get(playerId) || [];
    if (mistakes.length < 5) {
      return {
        hasEnoughData: false,
        message: `The report needs at least 5 flagged decisions to find a pattern. You have ${mistakes.length} so far.`
      };
    }

    const leaks = [];
    const streetMistakes = {};
    const typeMistakes = {};

    for (const mistake of mistakes) {
      streetMistakes[mistake.street] = (streetMistakes[mistake.street] || 0) + 1;
      const pattern = `${mistake.action}_when_gto_${mistake.gtoAction}`;
      typeMistakes[pattern] = (typeMistakes[pattern] || 0) + 1;
    }

    // Find most common leaks
    const sortedTypes = Object.entries(typeMistakes).sort((a, b) => b[1] - a[1]);

    for (const [pattern, count] of sortedTypes.slice(0, 5)) {
      const [played, gto] = pattern.split('_when_gto_');
      const freq = Math.round(count / mistakes.length * 100);
      leaks.push({
        pattern,
        count,
        frequency: freq,
        description: this.describeLeakPattern(played, gto),
        fix: this.getLeakFix(played, gto),
        examples: this.getLeakExamples(played, gto)
      });
    }

    const worstStreet = Object.entries(streetMistakes).sort((a, b) => b[1] - a[1])[0];

    return {
      hasEnoughData: true,
      totalMistakes: mistakes.length,
      leaks,
      worstStreet: worstStreet?.[0] || 'unknown',
      worstStreetName: STREET_NAMES[worstStreet?.[0]] || 'Unknown',
      worstStreetCount: worstStreet?.[1] || 0,
      summary: this.buildLeakSummary(leaks, worstStreet)
    };
  }

  buildLeakSummary(leaks, worstStreet) {
    if (leaks.length === 0) return 'No significant patterns detected. Keep playing!';
    const top = leaks[0];
    const streetName = STREET_NAMES[worstStreet?.[0]] || 'various streets';
    return `Your biggest weakness is "${top.description.toLowerCase()}". Most of your mistakes happen ${streetName.toLowerCase()}. ${top.fix.split(/(?<=[.!])\s/)[0]}`;
  }

  describeLeakPattern(played, gto) {
    if (played === 'fold' && (gto === 'call' || gto === 'raise')) {
      return 'Giving up too easily — folding hands that are worth playing';
    }
    if (played !== 'fold' && gto === 'fold') {
      return 'Chasing too much — putting money in with weak hands';
    }
    if (played === 'call' && gto === 'raise') {
      return 'Playing too timidly — just calling when you should raise with strong hands';
    }
    if (played === 'raise' && gto === 'call') {
      return 'Over-raising — raising too aggressively when just calling would be smarter';
    }
    if (played === 'check' && (gto === 'raise' || gto === 'bet')) {
      return 'Missing value — checking when you should bet your strong hands';
    }
    return `Playing ${played} in spots where ${gto} would be more profitable`;
  }

  getLeakFix(played, gto) {
    if (played === 'fold' && (gto === 'call' || gto === 'raise')) {
      return 'Before folding, do the math: compare what it costs to call vs what you could win. If your chance of winning is higher than the fraction of the pot you\'re paying, calling is profitable. You don\'t have to win every time — just often enough.';
    }
    if (played !== 'fold' && gto === 'fold') {
      return 'Be more disciplined about letting go of weak hands. It\'s tempting to "see one more card," but those extra calls add up. Ask yourself: "If I played this spot 100 times, would I make money?" If the answer is no, fold.';
    }
    if (played === 'call' && gto === 'raise') {
      return 'When you have a strong hand, raise instead of just calling! Raising builds bigger pots when you\'re the favorite and forces opponents to pay more to stay in. A raise also gives you information about whether your opponent has a strong hand too.';
    }
    if (played === 'raise' && gto === 'call') {
      return 'Not every strong hand needs a raise. Sometimes calling keeps weaker hands in the pot (so they can pay you off later) and disguises the strength of your hand. Save the big raises for your very best and very worst hands.';
    }
    if (played === 'check' && (gto === 'raise' || gto === 'bet')) {
      return 'Don\'t be afraid to bet when you have a good hand! Checking gives opponents a free chance to improve. A bet either wins the pot right away or gets called by a worse hand — both good outcomes for you.';
    }
    return `Try ${gto} more often in these situations instead of ${played}. Review the coaching tips for specific reasoning.`;
  }

  getLeakExamples(played, gto) {
    if (played === 'fold' && gto === 'call') {
      return 'Example: The pot is $20, someone bets $5, and your hand wins about 30% of the time. You\'re paying $5 for a chance to win $25 — you only need to win 20% of the time. That\'s a profitable call!';
    }
    if (played === 'call' && gto === 'fold') {
      return 'Example: The pot is $10, someone bets $10, and your hand only wins 20% of the time. You\'re paying $10 for $20 — you need to win 33%. At 20%, you\'re losing money every time you call.';
    }
    if (played === 'call' && gto === 'raise') {
      return 'Example: You have top pair with a good kicker. Instead of just matching their bet, raise to 3x their bet. This charges draws and gets value from weaker pairs.';
    }
    return '';
  }

  getSessionSummary(playerId, handHistories) {
    const played = (handHistories || []).flatMap(hand => {
      const me = hand.players.find(p => p.id === playerId);
      return me ? [{ hand, me }] : [];
    });
    if (played.length === 0) {
      return { hasData: false, message: 'No hands played yet. Start a game to see your stats!' };
    }

    const grades = played
      .map(({ hand }) => this.gradeHand(this.decisions.get(playerId)?.get(hand.handNumber) || []))
      .filter(grade => grade !== 'N/A');
    const nets = played.map(({ me }) => me.net);
    const handsWon = played.filter(({ hand }) => hand.winners.some(w => w.playerId === playerId)).length;
    const handsFolded = played.filter(({ me }) => me.folded).length;
    const leakReport = this.getLeakReport(playerId);
    const avgGrade = this.calculateAvgGrade(grades);

    return {
      hasData: true,
      handsPlayed: played.length,
      handsWon,
      handsFolded,
      handsLost: played.length - handsWon - handsFolded,
      winPct: Math.round((handsWon / played.length) * 100),
      netProfit: nets.reduce((sum, n) => sum + n, 0),
      biggestWin: Math.max(0, ...nets),
      biggestLoss: Math.min(0, ...nets),
      avgGrade,
      leakReport,
      topTip: this.getTopTip(leakReport),
      encouragement: this.getEncouragement(avgGrade)
    };
  }

  calculateAvgGrade(grades) {
    if (grades.length === 0) return 'N/A';
    const gradeValues = { 'A+': 10, 'A': 9, 'B+': 8, 'B': 7, 'C': 6, 'D': 4, 'F': 2 };
    const avg = grades.reduce((sum, g) => sum + (gradeValues[g] || 5), 0) / grades.length;
    if (avg >= 9.5) return 'A+';
    if (avg >= 8.5) return 'A';
    if (avg >= 7.5) return 'B+';
    if (avg >= 6.5) return 'B';
    if (avg >= 5) return 'C';
    if (avg >= 3) return 'D';
    return 'F';
  }

  getTopTip(leakReport) {
    if (!leakReport.hasEnoughData) return 'Keep playing to build your profile! The coach needs more data to give you personalized advice.';
    if (leakReport.leaks.length === 0) return 'Excellent play! Focus on maintaining consistency and keep studying hand ranges.';
    return leakReport.leaks[0].fix;
  }

  getEncouragement(grade) {
    if (grade === 'A+' || grade === 'A') return 'Outstanding work! You\'re making very few mistakes. Keep sharpening those skills.';
    if (grade === 'B+' || grade === 'B') return 'Good solid play! You\'re making mostly right decisions. Focus on the specific areas flagged in your leak report.';
    if (grade === 'C') return 'You\'re on the right track but have some areas to work on. Pay attention to the coaching suggestions and try to apply them.';
    if (grade === 'D' || grade === 'F') return 'Poker is a skill game and everyone starts somewhere. Focus on the basics: play fewer hands, pay attention to position, and check the math before calling big bets.';
    return 'Keep playing! Every hand is a learning opportunity.';
  }
}

module.exports = CoachingEngine;
