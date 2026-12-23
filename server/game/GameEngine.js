const { Deck } = require('../../shared/deck');
const { evaluateHand, compareHandValues } = require('../../shared/evaluator');
const { GAME_STATES, ACTIONS, DEFAULT_CONFIG, HAND_RANK_NAMES, MIDDLE_POSITIONS } = require('../../shared/constants');

const BETTING_STATES = new Set([
  GAME_STATES.PREFLOP, GAME_STATES.FLOP, GAME_STATES.TURN, GAME_STATES.RIVER
]);

const pct = (count, total) => (total > 0 ? Math.round((count / total) * 100) : 0);

function numberIn(value, min, max, fallback) {
  const n = Number(value);
  return value != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Config arrives from clients, so clamp everything to a playable table. */
function sanitizeConfig(config) {
  const c = config && typeof config === 'object' ? config : {};
  const half = n => Math.round(n * 2) / 2;
  const bigBlind = half(numberIn(c.bigBlind, 1, 1e6, DEFAULT_CONFIG.bigBlind));
  const smallBlind = Math.min(bigBlind, half(numberIn(c.smallBlind, 0.5, 1e6, bigBlind / 2)));
  return {
    ...DEFAULT_CONFIG,
    smallBlind,
    bigBlind,
    startingStack: Math.round(numberIn(c.startingStack, bigBlind * 2, bigBlind * 10000, bigBlind * 100)),
    maxPlayers: Math.round(numberIn(c.maxPlayers, 2, 10, DEFAULT_CONFIG.maxPlayers)),
    // Smallest chip in play. Half-dollar games need half-dollar chips.
    chipUnit: Number.isInteger(smallBlind) && Number.isInteger(bigBlind) ? 1 : 0.5
  };
}

class GameEngine {
  constructor(tableId, config = {}) {
    this.tableId = tableId;
    this.config = sanitizeConfig(config);
    this.players = new Map();
    this.seats = new Array(this.config.maxPlayers).fill(null);
    this.deck = new Deck();
    this.communityCards = [];
    this.pot = 0;
    this.state = GAME_STATES.WAITING;
    this.dealerIndex = 0;
    this.sbIndex = -1;
    this.bbIndex = -1;
    this.currentPlayerIndex = -1;
    this.currentBet = 0;
    this.minRaise = this.config.bigBlind;
    this.handNumber = 0;
    this.actionHistory = [];
    this.streetActions = [];
    // Players who have responded to the current bet level.
    this.playersActedThisStreet = new Set();
    // Players who have had a turn this street, whatever has happened since.
    this.hadTurnThisStreet = new Set();
    this.handHistory = [];
    this.lastResult = null;
    // Who won each main and side pot of the last hand, by all-in level.
    this.potResults = [];
  }

  // ---------------------------------------------------------------- seating

  addPlayer(playerId, name, isAI = false, aiType = null) {
    if (this.players.has(playerId)) return this.getPlayerSeat(playerId);

    const seatIndex = this.seats.findIndex(s => s === null);
    if (seatIndex === -1) return -1;

    this.players.set(playerId, {
      id: playerId,
      name: name || `Player ${seatIndex + 1}`,
      stack: this.config.startingStack,
      startStack: this.config.startingStack,
      holeCards: [],
      bet: 0,
      totalBetThisHand: 0,
      // Anyone who sits down mid-hand waits for the next deal.
      dealtIn: false,
      folded: this.isHandInProgress(),
      allIn: false,
      leaving: false,
      isAI,
      aiType,
      seatIndex,
      connected: true,
      handFlags: {},
      stats: {
        handsPlayed: 0,
        vpipHands: 0,
        pfrHands: 0,
        betsAndRaises: 0,
        calls: 0,
        facedBet: 0,
        foldedToBet: 0,
        threeBetOpps: 0,
        threeBetCount: 0,
        sawFlop: 0,
        wentToShowdown: 0,
        netProfit: 0
      }
    });
    this.seats[seatIndex] = playerId;
    return seatIndex;
  }

  /**
   * Take a player off the table. During a hand they are folded and keep their
   * seat until it ends, so the chips they put in stay in the pot. Returns an
   * action result when that fold moved the hand along, otherwise null.
   */
  removePlayer(playerId) {
    const player = this.players.get(playerId);
    if (!player) return null;

    if (!this.isHandInProgress() || !player.dealtIn) {
      this.unseat(player);
      return null;
    }

    player.leaving = true;
    if (player.folded || player.allIn) return null;

    if (this.getCurrentPlayer()?.id === playerId) {
      return this.processAction(playerId, { type: ACTIONS.FOLD });
    }

    // Out of turn: fold them, then see whether that ended the round or hand.
    player.folded = true;
    const result = this.newResult({ type: ACTIONS.FOLD, player: player.name, playerId });
    this.recordAction(result.action);
    if (this.getPlayersInHand().length === 1 || this.shouldAdvanceStreet()) {
      this.moveOn(result);
    }
    return result;
  }

  unseat(player) {
    this.seats[player.seatIndex] = null;
    this.players.delete(player.id);
  }

  getPlayerSeat(playerId) {
    return this.players.get(playerId)?.seatIndex ?? -1;
  }

  getSeatedPlayers() {
    return this.seats.map(id => this.players.get(id)).filter(Boolean);
  }

  getDealtPlayers() {
    return this.getSeatedPlayers().filter(p => p.dealtIn);
  }

  getPlayersInHand() {
    return this.getDealtPlayers().filter(p => !p.folded);
  }

  getPlayersWhoCanAct() {
    return this.getPlayersInHand().filter(p => !p.allIn);
  }

  isHandInProgress() {
    return BETTING_STATES.has(this.state);
  }

  canStartHand() {
    if (this.isHandInProgress()) return false;
    // Broke players are topped up at the deal, so only seats matter here.
    return this.getSeatedPlayers().filter(p => !p.leaving).length >= this.config.minPlayers;
  }

  // ------------------------------------------------------------- hand setup

  /**
   * Deal a new hand. If the blinds put everyone all-in the hand can already be
   * over when this returns; `lastResult` then holds the outcome.
   */
  startHand() {
    if (!this.canStartHand()) return false;

    for (const player of this.getSeatedPlayers()) {
      if (player.leaving) this.unseat(player);
    }

    this.handNumber++;
    this.deck.reset();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = 0;
    this.minRaise = this.config.bigBlind;
    this.actionHistory = [];
    this.lastResult = null;
    this.potResults = [];
    this.resetStreet();

    for (const player of this.players.values()) {
      if (player.stack <= 0) player.stack = this.config.startingStack; // rebuy
      player.startStack = player.stack;
      player.holeCards = [];
      player.bet = 0;
      player.totalBetThisHand = 0;
      player.dealtIn = true;
      player.folded = false;
      player.allIn = false;
      player.handFlags = {};
      player.stats.handsPlayed++;
    }

    this.dealerIndex = this.nextSeat(this.dealerIndex);
    this.postBlinds();
    for (const player of this.getSeatedPlayers()) player.holeCards = this.deck.deal(2);

    this.state = GAME_STATES.PREFLOP;
    this.setFirstToAct();

    if (this.shouldAdvanceStreet()) {
      const result = this.newResult(null);
      this.moveOn(result);
      this.lastResult = result;
    }
    return true;
  }

  postBlinds() {
    const headsUp = this.getDealtPlayers().length === 2;
    this.sbIndex = headsUp ? this.dealerIndex : this.nextSeat(this.dealerIndex);
    this.bbIndex = this.nextSeat(this.sbIndex);
    this.commit(this.playerAt(this.sbIndex), this.config.smallBlind);
    this.commit(this.playerAt(this.bbIndex), this.config.bigBlind);
    this.currentBet = this.config.bigBlind;
  }

  /** Move up to `amount` from a player's stack into the pot. */
  commit(player, amount) {
    const paid = Math.min(amount, player.stack);
    player.stack -= paid;
    player.bet += paid;
    player.totalBetThisHand += paid;
    this.pot += paid;
    if (player.stack === 0) player.allIn = true;
    return paid;
  }

  playerAt(seatIndex) {
    return this.players.get(this.seats[seatIndex]);
  }

  /** Next occupied, dealt-in seat clockwise that passes `test`; -1 if none. */
  nextSeat(fromIndex, test = () => true) {
    for (let step = 1; step <= this.seats.length; step++) {
      const index = (fromIndex + step) % this.seats.length;
      const player = this.playerAt(index);
      if (player?.dealtIn && test(player)) return index;
    }
    return -1;
  }

  setFirstToAct() {
    const from = this.state === GAME_STATES.PREFLOP ? this.bbIndex : this.dealerIndex;
    this.currentPlayerIndex = this.nextSeat(from, p => !p.folded && !p.allIn);
  }

  resetStreet() {
    this.streetActions = [];
    this.playersActedThisStreet = new Set();
    this.hadTurnThisStreet = new Set();
  }

  // ---------------------------------------------------------------- actions

  getCurrentPlayer() {
    if (!this.isHandInProgress() || this.currentPlayerIndex === -1) return null;
    return this.playerAt(this.currentPlayerIndex) || null;
  }

  /**
   * An all-in for less than a full raise does not reopen the betting: someone
   * who has already acted may only raise again once they face a full raise.
   */
  canRaise(player) {
    if (!player || !player.dealtIn || player.folded || player.allIn) return false;
    const toCall = this.currentBet - player.bet;
    if (player.stack <= toCall) return false;
    // With everybody else all-in there is no one left to raise.
    if (!this.getPlayersWhoCanAct().some(p => p.id !== player.id)) return false;
    return !this.hadTurnThisStreet.has(player.id) || toCall >= this.minRaise;
  }

  getValidActions(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.dealtIn || player.folded || player.allIn) return [];

    const toCall = Math.max(0, this.currentBet - player.bet);
    const total = player.stack + player.bet;
    const actions = [{ type: ACTIONS.FOLD }];

    if (toCall === 0) actions.push({ type: ACTIONS.CHECK });
    else if (player.stack > toCall) actions.push({ type: ACTIONS.CALL, amount: toCall });

    if (this.canRaise(player)) {
      const min = this.currentBet + this.minRaise;
      if (total > min) actions.push({ type: ACTIONS.RAISE, min, max: total });
      actions.push({ type: ACTIONS.ALL_IN, amount: total });
    } else if (toCall > 0 && player.stack <= toCall) {
      actions.push({ type: ACTIONS.ALL_IN, amount: total });
    }
    return actions;
  }

  newResult(action) {
    return { success: true, action, advanceStreet: false, handComplete: false };
  }

  processAction(playerId, action) {
    const fail = error => ({ success: false, error });
    const player = this.players.get(playerId);
    if (!player) return fail('Player not found');
    if (this.getCurrentPlayer()?.id !== playerId) return fail('Not your turn');

    const toCall = Math.max(0, this.currentBet - player.bet);
    const base = { player: player.name, playerId };
    let played;

    switch (action?.type) {
      case ACTIONS.FOLD:
        player.folded = true;
        played = { type: ACTIONS.FOLD, ...base };
        break;

      case ACTIONS.CHECK:
        if (toCall > 0) return fail('Cannot check, there is a bet to call');
        played = { type: ACTIONS.CHECK, ...base };
        break;

      case ACTIONS.CALL:
        if (toCall === 0) return fail('There is nothing to call');
        played = this.call(player, toCall, base);
        break;

      case ACTIONS.BET:
      case ACTIONS.RAISE: {
        const unit = this.config.chipUnit;
        const total = player.stack + player.bet;
        const requested = Number(action.amount);
        if (!Number.isFinite(requested)) return fail('Invalid raise amount');
        const amount = requested >= total ? total : Math.round(requested / unit) * unit;
        if (requested > total) return fail('Not enough chips');
        if (!this.canRaise(player)) return fail('You can only call or fold here');
        if (amount < this.currentBet + this.minRaise && amount < total) {
          return fail(`Minimum raise is ${this.currentBet + this.minRaise}`);
        }
        played = this.raiseTo(player, amount, base);
        break;
      }

      case ACTIONS.ALL_IN:
        // Shoving over players who are all-in already is just a call.
        if (player.stack <= toCall || (toCall > 0 && this.getPlayersWhoCanAct().length === 1)) played = this.call(player, toCall, base);
        else if (!this.canRaise(player)) return fail('You can only call or fold here');
        else played = this.raiseTo(player, player.stack + player.bet, base);
        break;

      default:
        return fail('Invalid action');
    }

    this.trackStats(player, played, toCall);
    this.playersActedThisStreet.add(playerId);
    this.hadTurnThisStreet.add(playerId);
    this.recordAction(played);

    const result = this.newResult(played);
    if (this.getPlayersInHand().length === 1 || this.shouldAdvanceStreet()) {
      this.moveOn(result);
    } else {
      this.currentPlayerIndex = this.nextSeat(this.currentPlayerIndex, p => !p.folded && !p.allIn);
    }
    return result;
  }

  call(player, toCall, base) {
    const amount = this.commit(player, toCall);
    // `raise` tells an all-in that raised apart from an all-in call.
    return player.allIn
      ? { type: ACTIONS.ALL_IN, amount: player.bet, raise: false, ...base }
      : { type: ACTIONS.CALL, amount, ...base };
  }

  raiseTo(player, amount, base) {
    const opening = this.currentBet === 0;
    const increase = amount - this.currentBet;
    this.commit(player, amount - player.bet);
    if (increase >= this.minRaise) this.minRaise = increase;
    this.currentBet = amount;
    this.playersActedThisStreet = new Set();
    if (player.allIn) return { type: ACTIONS.ALL_IN, amount, raise: true, ...base };
    return { type: opening ? ACTIONS.BET : ACTIONS.RAISE, amount, raise: true, ...base };
  }

  recordAction(action) {
    this.streetActions.push(action);
    this.actionHistory.push({ ...action, street: this.state, pot: this.pot });
  }

  trackStats(player, action, toCall) {
    const { stats, handFlags } = player;
    const putChipsIn = action.type !== ACTIONS.FOLD && action.type !== ACTIONS.CHECK;
    const once = (flag, stat) => {
      if (!handFlags[flag]) { handFlags[flag] = true; stats[stat]++; }
    };

    if (this.state === GAME_STATES.PREFLOP) {
      const priorRaises = this.actionHistory.filter(a => a.raise).length;
      if (putChipsIn) once('vpip', 'vpipHands');
      if (action.raise) once('pfr', 'pfrHands');
      if (priorRaises === 1) {
        once('threeBetOpp', 'threeBetOpps');
        if (action.raise) once('threeBet', 'threeBetCount');
      }
    } else if (toCall > 0) {
      stats.facedBet++;
      if (action.type === ACTIONS.FOLD) stats.foldedToBet++;
    }

    if (action.raise) stats.betsAndRaises++;
    else if (putChipsIn) stats.calls++;
  }

  // --------------------------------------------------------- street and pot

  shouldAdvanceStreet() {
    const canAct = this.getPlayersWhoCanAct();
    if (canAct.length === 0) return true;
    if (canAct.length === 1) {
      // Everyone else is all-in: the last player only acts if they owe chips.
      const [last] = canAct;
      const owed = Math.max(0, ...this.getPlayersInHand().filter(p => p !== last).map(p => p.bet));
      return last.bet >= owed;
    }
    return canAct.every(p => this.playersActedThisStreet.has(p.id) && p.bet === this.currentBet);
  }

  /** Finish the hand or deal the next street, running it out if betting is over. */
  moveOn(result) {
    if (this.getPlayersInHand().length === 1) return this.finishHand(result, false);

    result.advanceStreet = true;
    do {
      if (this.state === GAME_STATES.RIVER) return this.finishHand(result, true);
      this.dealNextStreet();
    } while (this.getPlayersWhoCanAct().length <= 1);

    this.setFirstToAct();
  }

  dealNextStreet() {
    for (const player of this.players.values()) player.bet = 0;
    this.currentBet = 0;
    this.minRaise = this.config.bigBlind;
    this.resetStreet();

    if (this.state === GAME_STATES.PREFLOP) {
      this.communityCards = this.deck.deal(3);
      this.state = GAME_STATES.FLOP;
      for (const p of this.getPlayersInHand()) p.stats.sawFlop++;
    } else {
      this.communityCards.push(this.deck.dealOne());
      this.state = this.state === GAME_STATES.FLOP ? GAME_STATES.TURN : GAME_STATES.RIVER;
    }
  }

  finishHand(result, showdown) {
    this.returnUncalledBet();
    const pot = this.pot;
    const winners = showdown ? this.resolveShowdown() : this.resolveUncontested();
    this.pot = 0;
    this.currentPlayerIndex = -1;
    this.state = GAME_STATES.HAND_COMPLETE;
    this.wentToShowdown = showdown;

    for (const w of winners) {
      const player = this.players.get(w.playerId);
      w.stackBefore = player.startStack;
      w.stackAfter = player.stack;
      w.netGain = player.stack - player.startStack;
    }
    for (const p of this.getDealtPlayers()) p.stats.netProfit += p.stack - p.startStack;

    result.handComplete = true;
    result.showdown = showdown;
    result.winners = winners;
    this.recordHandHistory(winners, pot);
  }

  /** Chips nobody could match go back to the bettor instead of being "won". */
  returnUncalledBet() {
    const [top, second] = this.getDealtPlayers().sort((a, b) => b.totalBetThisHand - a.totalBetThisHand);
    const excess = top.totalBetThisHand - (second?.totalBetThisHand || 0);
    if (excess <= 0) return;
    top.stack += excess;
    top.totalBetThisHand -= excess;
    top.bet = Math.max(0, top.bet - excess);
    this.pot -= excess;
  }

  resolveUncontested() {
    const [winner] = this.getPlayersInHand();
    winner.stack += this.pot;
    return [{
      playerId: winner.id, name: winner.name, amount: this.pot,
      hand: null, holeCards: winner.holeCards
    }];
  }

  resolveShowdown() {
    const contenders = this.getPlayersInHand();
    const hands = new Map(contenders.map(p => [p.id, evaluateHand(p.holeCards, this.communityCards)]));
    const winners = new Map();
    const unit = this.config.chipUnit;
    // Odd chips go to the first winner left of the button.
    const fromButton = p => (p.seatIndex - this.dealerIndex - 1 + this.seats.length) % this.seats.length;

    for (const player of contenders) player.stats.wentToShowdown++;

    for (const pot of this.calculatePots(contenders)) {
      const best = pot.eligible.reduce((a, b) =>
        compareHandValues(hands.get(b.id), hands.get(a.id)) > 0 ? b : a);
      const tied = pot.eligible
        .filter(p => compareHandValues(hands.get(p.id), hands.get(best.id)) === 0)
        .sort((a, b) => fromButton(a) - fromButton(b));

      this.potResults.push({ level: pot.level, winners: tied.map(p => p.id) });

      const share = Math.floor(pot.amount / tied.length / unit) * unit;
      let odd = pot.amount - share * tied.length;
      for (const player of tied) {
        const extra = Math.min(unit, odd);
        odd -= extra;
        player.stack += share + extra;
        const entry = winners.get(player.id) || {
          playerId: player.id,
          name: player.name,
          amount: 0,
          hand: hands.get(player.id),
          handName: HAND_RANK_NAMES[hands.get(player.id).rank],
          holeCards: player.holeCards
        };
        entry.amount += share + extra;
        winners.set(player.id, entry);
      }
    }
    return [...winners.values()].sort((a, b) => b.amount - a.amount);
  }

  /** Main pot and side pots, one layer per distinct all-in level. */
  calculatePots(contenders) {
    const levels = [...new Set(contenders.map(p => p.totalBetThisHand))].sort((a, b) => a - b);
    const contributors = this.getDealtPlayers();
    let below = 0;
    return levels.map((level, i) => {
      // A folded player can have put in more than the top remaining level.
      const cap = i === levels.length - 1 ? Infinity : level;
      const amount = contributors.reduce((sum, p) =>
        sum + Math.max(0, Math.min(p.totalBetThisHand, cap) - below), 0);
      below = level;
      return { level, amount, eligible: contenders.filter(p => p.totalBetThisHand >= level) };
    });
  }

  recordHandHistory(winners, pot) {
    this.handHistory.push({
      handNumber: this.handNumber,
      players: this.getDealtPlayers().map(p => ({
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        position: this.getPlayerPosition(p.seatIndex),
        holeCards: [...p.holeCards],
        stack: p.stack,
        net: p.stack - p.startStack,
        folded: p.folded,
        totalBetThisHand: p.totalBetThisHand
      })),
      communityCards: [...this.communityCards],
      actions: [...this.actionHistory],
      winners,
      showdown: this.wentToShowdown,
      pot
    });
    if (this.handHistory.length > 100) this.handHistory.shift();
  }

  // ------------------------------------------------------------------ views

  getPlayerPosition(seatIndex) {
    if (seatIndex === this.dealerIndex) return 'BTN';
    if (seatIndex === this.sbIndex) return 'SB';
    if (seatIndex === this.bbIndex) return 'BB';

    const labels = MIDDLE_POSITIONS[this.getDealtPlayers().length] || [];
    let seat = this.bbIndex;
    for (const label of labels) {
      seat = this.nextSeat(seat);
      if (seat === seatIndex) return label;
    }
    return 'MP';
  }

  /**
   * Whether `viewerId` may see a player's hole cards. Everyone sees their own
   * and anything tabled at showdown. Once a hand is over the bots also reveal
   * theirs, as a study aid; a human's mucked hand always stays private.
   */
  canSeeCards(player, viewerId) {
    if (player.id === viewerId) return true;
    if (this.state !== GAME_STATES.HAND_COMPLETE) return false;
    return player.isAI || (this.wentToShowdown && !player.folded);
  }

  getStats(player) {
    const s = player.stats;
    return {
      handsPlayed: s.handsPlayed,
      vpip: pct(s.vpipHands, s.handsPlayed),
      pfr: pct(s.pfrHands, s.handsPlayed),
      aggression: +(s.betsAndRaises / Math.max(1, s.calls)).toFixed(1),
      threeBet: pct(s.threeBetCount, s.threeBetOpps),
      foldToBet: pct(s.foldedToBet, s.facedBet),
      facedBet: s.facedBet,
      wtsd: pct(s.wentToShowdown, s.sawFlop),
      netProfit: s.netProfit
    };
  }

  getGameState(forPlayerId = null) {
    const complete = this.state === GAME_STATES.HAND_COMPLETE;
    return {
      tableId: this.tableId,
      state: this.state,
      players: this.getSeatedPlayers().map(p => ({
        id: p.id,
        name: p.name,
        stack: p.stack,
        bet: p.bet,
        totalBetThisHand: p.totalBetThisHand,
        dealtIn: p.dealtIn,
        folded: p.folded,
        allIn: p.allIn,
        isAI: p.isAI,
        aiType: p.aiType,
        seatIndex: p.seatIndex,
        position: this.getPlayerPosition(p.seatIndex),
        isDealer: p.seatIndex === this.dealerIndex,
        isSB: p.seatIndex === this.sbIndex,
        isBB: p.seatIndex === this.bbIndex,
        connected: p.connected,
        canRaise: this.canRaise(p),
        net: complete && p.dealtIn ? p.stack - p.startStack : 0,
        holeCards: this.canSeeCards(p, forPlayerId) ? p.holeCards : [],
        stats: this.getStats(p)
      })),
      communityCards: this.communityCards,
      pot: this.pot,
      currentBet: this.currentBet,
      minRaiseTo: this.currentBet + this.minRaise,
      currentPlayerIndex: this.currentPlayerIndex,
      currentPlayerId: this.getCurrentPlayer()?.id || null,
      dealerIndex: this.dealerIndex,
      handNumber: this.handNumber,
      config: this.config,
      streetActions: this.streetActions,
      actionHistory: this.actionHistory
    };
  }

  /** Hand history as `viewerId` is allowed to see it. */
  getHandHistory(viewerId) {
    return this.handHistory.map(hand => {
      const hidden = p => p.id !== viewerId && !p.isAI && (p.folded || !hand.showdown);
      const hiddenIds = new Set(hand.players.filter(hidden).map(p => p.id));
      return {
        ...hand,
        players: hand.players.map(p => (hiddenIds.has(p.id) ? { ...p, holeCards: [] } : p)),
        winners: hand.winners.map(w => (hiddenIds.has(w.playerId) ? { ...w, holeCards: [] } : w))
      };
    });
  }
}

module.exports = GameEngine;
