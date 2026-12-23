const { ACTIONS } = require('../../shared/constants');
const { getStrategy } = require('../gto/strategy');

/**
 * Each opponent plays the shared strategy core bent by its own `style` (see
 * BALANCED in ../gto/strategy.js). vpipTarget / pfrTarget are what each
 * style produces at a table with all ten; tests hold the bots to them.
 */
const AI_PROFILES = {
  gto_bot: {
    name: 'GTO Bot',
    description: 'Plays near-optimal game theory strategy',
    vpipTarget: 18, pfrTarget: 11,
    style: {}
  },
  aggro_pro: {
    name: 'Aggro Pro',
    description: 'Aggressive professional player who puts pressure on opponents',
    vpipTarget: 24, pfrTarget: 18,
    adapts: true,
    style: { width: 1.75, callWidth: 1.2, aggression: 1.2, bluff: 1.5, sizing: 1.15, slowplay: 0.05 }
  },
  nit_reg: {
    name: 'Nit Reg',
    description: 'Very tight regular who only plays premium hands',
    vpipTarget: 10, pfrTarget: 7,
    style: { width: 0.6, callWidth: 0.55, aggression: 0.85, bluff: 0.4, stickiness: -0.05, skill: 0.9 }
  },
  loose_rec: {
    name: 'Loose Rec',
    description: 'Recreational player who plays too many hands and calls too much',
    vpipTarget: 41, pfrTarget: 12,
    style: { width: 2.7, callWidth: 3.0, passivity: 0.6, aggression: 0.65, bluff: 0.6, stickiness: 0.07, skill: 0.35 }
  },
  elite_hybrid: {
    name: 'Elite Hybrid',
    description: 'Expert player who mixes GTO with exploitative adjustments',
    vpipTarget: 18, pfrTarget: 11,
    adapts: true,
    style: {}
  },
  maniac: {
    name: 'The Maniac',
    description: 'Hyper-aggressive player who bets and raises at every opportunity',
    vpipTarget: 46, pfrTarget: 35,
    style: { width: 3.3, callWidth: 2.6, aggression: 1.4, bluff: 2.3, stickiness: 0.05, sizing: 1.35, slowplay: 0, skill: 0.5 }
  },
  rock: {
    name: 'The Rock',
    description: 'Ultra-tight player who only plays the absolute best hands',
    vpipTarget: 9, pfrTarget: 5,
    style: { width: 0.5, callWidth: 0.5, aggression: 0.8, bluff: 0.15, stickiness: -0.08, skill: 0.85 }
  },
  trappy: {
    name: 'Trappy Mike',
    description: 'Deceptive player who slow-plays strong hands and sets traps',
    vpipTarget: 24, pfrTarget: 10,
    adapts: true,
    style: { width: 1.4, callWidth: 1.6, passivity: 0.3, aggression: 0.9, bluff: 0.8, slowplay: 0.6 }
  },
  calling_station: {
    name: 'Calling Carl',
    description: 'Loves to call everything — rarely folds and rarely raises',
    vpipTarget: 49, pfrTarget: 7,
    style: { width: 3.2, callWidth: 4, passivity: 0.8, aggression: 0.35, bluff: 0.15, stickiness: 0.13, skill: 0.2 }
  },
  lag_shark: {
    name: 'LAG Shark',
    description: 'Loose-aggressive shark who plays many hands very aggressively',
    vpipTarget: 32, pfrTarget: 24,
    adapts: true,
    style: { width: 2.2, callWidth: 1.6, aggression: 1.2, bluff: 1.45, slowplay: 0.05 }
  }
};

const MIN_READ = 15; // postflop bets faced before a fold-rate read is trusted

class AIEngine {
  constructor(profile = 'gto_bot') {
    this.profileKey = AI_PROFILES[profile] ? profile : 'gto_bot';
    this.profile = AI_PROFILES[this.profileKey];
  }

  static getProfiles() {
    return Object.entries(AI_PROFILES).map(([key, p]) => ({
      key, name: p.name, description: p.description
    }));
  }

  /** Shift the style to exploit what this table has shown so far. */
  adaptedStyle(gameState, playerId) {
    const style = { ...this.profile.style };
    if (!this.profile.adapts) return style;

    const reads = gameState.players.filter(p =>
      p.id !== playerId && !p.folded && p.stats?.facedBet >= MIN_READ);
    if (reads.length === 0) return style;

    const avg = key => reads.reduce((sum, p) => sum + p.stats[key], 0) / reads.length;
    const folds = avg('foldToBet');
    const aggression = avg('aggression');
    const scale = (key, factor, base = 1) => { style[key] = (style[key] ?? base) * factor; };

    if (folds > 55) scale('bluff', 1.6);                 // they give up: bluff more
    else if (folds < 35) {                               // they never fold:
      scale('bluff', 0.35);                              // stop bluffing and
      scale('aggression', 1.15);                         // bet good hands harder
      scale('sizing', 1.15);
    }
    if (aggression > 2.5) style.stickiness = (style.stickiness || 0) + 0.03;      // bluff-catch
    else if (aggression < 0.8) style.stickiness = (style.stickiness || 0) - 0.04; // believe them
    return style;
  }

  decide(gameState, playerId) {
    const strategy = getStrategy(gameState, playerId, {
      style: this.adaptedStyle(gameState, playerId),
      iterations: 600
    });
    if (!strategy) return null;

    let roll = Math.random();
    for (const [move, freq] of Object.entries(strategy.freqs)) {
      roll -= freq;
      if (roll <= 0) return this.toAction(move, strategy);
    }
    return this.toAction(Object.keys(strategy.freqs).pop(), strategy);
  }

  toAction(move, strategy) {
    if (move === 'raise') return { type: ACTIONS.RAISE, amount: strategy.raiseTo };
    return { type: move };
  }
}

module.exports = { AIEngine, AI_PROFILES };
