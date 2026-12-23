const { rooms, levels, chipUnit } = require('../../shared/campaign.json');
const { AI_PROFILES } = require('../ai/AIEngine');

const EVENTS = new Map(rooms.flatMap(room => room.events.map(event => [event.id, { room, event }])));

const FIRST = `Dolores Vince Marcy Otis Lena Hank Priya Gus Yolanda Walt Simone Dmitri Carla Ned Imani Frankie Ruth
  Mateo Bev Sanjay Trudy Leon Ingrid Desmond Wanda Kenji Rosa Clyde Noor Arlo Hattie Pavel Joyce Rex Amina Stu Celeste
  Murray Tess Omar Fern Duke Mei Roland Gina Ezra Pearl Hugo Nadia Boyd Lorna Kofi Edie Marcel Bree Sven Opal Tariq June
  Barney Elena Cliff Zadie Norm Anouk Percy`.split(/\s+/);
const INITIALS = 'ABCDEFGHJKLMNPRSTVW';

const random = n => Math.floor(Math.random() * n);
const pick = list => list[random(list.length)];
const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
const dollars = n => `$${n.toLocaleString('en-US')}`;

/**
 * One cash game or tournament of the campaign, wrapped around an ordinary table.
 *
 * It decides who sits where, when blinds go up and what each finish pays; the
 * engine still plays the hands. In a tournament with more than one table, the
 * players elsewhere (`field`) are played out in outline, chip for chip, so the
 * standings always add up. The career itself, bankroll included, lives in the
 * player's browser: this only reports what went in and what comes out.
 */
class CampaignSession {
  /** `seat(name, type)` puts a bot at the table and returns its engine player. */
  constructor(eventId, { engine, seat, unseat }) {
    const found = EVENTS.get(eventId);
    if (!found) throw new Error('Unknown event');
    Object.assign(this, found, { engine, seat, unseat });
    this.tournament = this.event.kind === 'tournament';
    this.status = 'playing'; // playing, broke (cash game, may buy back in) or finished
    this.invested = 0;
    this.payout = 0;
    this.hands = 0;
    this.level = 0;
    this.handsAtLevel = 0;
    this.bounties = 0;
    this.knockouts = 0;
    this.place = null;
    this.field = [];
    this.notices = [];
    this.names = new Set();
  }

  static has(eventId) {
    return EVENTS.has(eventId);
  }

  /** Table settings for an event, for building its engine. */
  static config(eventId) {
    const { event } = EVENTS.get(eventId);
    const [smallBlind, bigBlind] = event.kind === 'tournament' ? levels[0] : [event.smallBlind, event.bigBlind];
    return { smallBlind, bigBlind, startingStack: event.stack || event.max, maxPlayers: event.seats };
  }

  get hero() {
    return this.engine.players.get(this.heroId);
  }

  // ---------------------------------------------------------------- set-up

  begin(heroId, buyIn) {
    const { event, room } = this;
    this.heroId = heroId;
    if (this.tournament) {
      this.invested = event.buyIn;
      this.hero.stack = event.stack;
      const regular = this.newcomer(room.regular);
      const others = Array.from({ length: event.entrants - 2 }, () => this.newcomer());
      this.field = [regular, ...others].map(p => ({ ...p, stack: event.stack }));
      // The room's regular always starts at your table.
      const own = this.field.splice(0, event.seats - 1);
      for (const player of own) this.sit(player);
      this.applyLevel();
    } else {
      this.invested = this.checkBuyIn(buyIn);
      this.hero.stack = this.invested;
      this.sit({ ...this.newcomer(room.regular), stack: event.max });
      while (this.engine.getSeatedPlayers().length < event.seats) this.sit(this.cashPlayer());
    }
    this.engine.dealerIndex = random(event.seats);
  }

  checkBuyIn(amount) {
    const { min, max } = this.event;
    if (!Number.isInteger(amount) || amount < min || amount > max) throw new Error('Invalid buy-in');
    return amount;
  }

  /** A new face. Regulars go by the name they have in the guide. */
  newcomer(type) {
    if (type) {
      this.names.add(AI_PROFILES[type].name);
      return { name: AI_PROFILES[type].name, type };
    }
    let name;
    do name = `${pick(FIRST)} ${pick(INITIALS)}.`; while (this.names.has(name));
    this.names.add(name);
    return { name, type: pick(this.room.pool) };
  }

  cashPlayer() {
    const { min, max, bigBlind } = this.event;
    const stack = Math.round((min + (max - min) * (0.35 + Math.random() * 0.65)) / bigBlind) * bigBlind;
    return { ...this.newcomer(), stack };
  }

  sit({ name, type, stack }) {
    const player = this.seat(name, type);
    player.stack = stack;
    player.startStack = stack;
  }

  applyLevel() {
    const [smallBlind, bigBlind] = levels[this.level];
    Object.assign(this.engine.config, { smallBlind, bigBlind, chipUnit });
  }

  // ----------------------------------------------------------- between hands

  bots() {
    return this.engine.getSeatedPlayers().filter(p => p.id !== this.heroId);
  }

  /** Players still in the tournament. Only meaningful between hands. */
  get remaining() {
    return this.field.length + this.engine.getSeatedPlayers().filter(p => p.stack > 0).length;
  }

  notify(text, tone = 'plain') {
    this.notices.push({ id: `${this.hands}-${this.notices.length}`, text, tone });
  }

  /** Get the table ready for the next hand. False if there is not going to be one. */
  prepare() {
    if (this.status !== 'playing' || this.engine.isHandInProgress()) return false;
    this.notices = [];
    if (this.tournament) this.prepareTournament();
    else this.prepareCash();
    this.hands++;
    return true;
  }

  prepareCash() {
    const { bigBlind, max, min } = this.event;
    const regular = AI_PROFILES[this.room.regular].name;
    for (const bot of this.bots()) {
      if (bot.name === regular) {
        if (bot.stack < min) bot.stack = max; // never misses a night, always reloads
        continue;
      }
      const broke = bot.stack < bigBlind * 5;
      // Somebody sitting on a heap of chips eventually takes them home.
      if (!broke && !(bot.stack > max * 2.5 && Math.random() < 0.12)) continue;
      this.leave(bot);
      const next = this.cashPlayer();
      this.sit(next);
      this.notify(`${bot.name} ${broke ? 'is broke and leaves' : `cashes out ${dollars(bot.stack)}`}. ${next.name} sits down.`);
    }
  }

  leave(bot) {
    this.names.delete(bot.name);
    this.unseat(bot);
  }

  prepareTournament() {
    const { seats, pace, prizes, duel } = this.event;
    const before = this.lastRemaining ?? this.remaining;
    for (const bot of this.bots()) if (bot.stack <= 0) this.leave(bot);
    if (this.hands > 0) this.playField();

    let arrivals = 0;
    while (this.field.length && this.engine.getSeatedPlayers().length < seats) {
      this.sit(this.field.splice(random(this.field.length), 1)[0]);
      arrivals++;
    }

    if (this.handsAtLevel >= pace && this.level < levels.length - 1) {
      this.level++;
      this.handsAtLevel = 0;
      this.applyLevel();
      this.notify(`Blinds go up to ${levels[this.level].map(n => n.toLocaleString('en-US')).join('/')}.`);
    }
    this.handsAtLevel++;

    const left = this.remaining;
    this.lastRemaining = left;
    if (duel || this.hands === 0) return;
    const reached = n => before > n && left <= n;
    const paid = prizes.length;
    if (reached(paid)) this.notify(`You are in the money. ${dollars(prizes[left - 1])} is yours whatever happens now.`, 'good');
    else if (left > paid && left <= paid + 2 && before !== left) {
      this.notify(left === paid + 1 ? 'The bubble: one more player goes home with nothing.' : 'Two more players out, then everyone left is paid.', 'tense');
    }
    if (reached(seats)) this.notify('This is the final table.', 'good');
    else if (reached(2)) this.notify(`Heads-up for the title. ${dollars(prizes[0] - prizes[1])} between first and second.`, 'good');
    else if (arrivals && !this.notices.length) this.notify(arrivals === 1 ? 'A player moves in from another table.' : `${arrivals} players move in from other tables.`);
  }

  /** One hand's worth of play at each of the other tables. */
  playField() {
    const bigBlind = levels[this.level][1];
    const tables = this.field.length / this.event.seats;
    let pots = Math.floor(tables) + (Math.random() < tables % 1 ? 1 : 0);
    while (pots-- > 0 && this.field.length > 1) {
      const a = pick(this.field);
      let b;
      do b = pick(this.field); while (b === a);
      const roll = Math.random();
      const size = roll < 0.6 ? 2 + Math.random() * 4 : roll < 0.86 ? 7 + Math.random() * 13 : Infinity;
      const chips = Math.min(a.stack, b.stack, Math.ceil(size * bigBlind / chipUnit) * chipUnit);
      const [winner, loser] = Math.random() < 0.5 ? [a, b] : [b, a];
      winner.stack += chips;
      loser.stack -= chips;
      if (loser.stack === 0) {
        this.field.splice(this.field.indexOf(loser), 1);
        this.names.delete(loser.name);
      }
    }
  }

  /** Work out what the finished hand means. */
  afterHand() {
    const { hero, event } = this;
    if (this.status !== 'playing') return;
    this.notices = [];
    if (!this.tournament) {
      if (hero.stack <= 0) this.status = 'broke';
      return;
    }

    const busted = this.engine.getDealtPlayers().filter(p => p.stack <= 0);
    for (const bot of busted) {
      if (bot === hero || !event.bounty) continue;
      const takers = this.engine.potResults.find(pot => pot.level === bot.totalBetThisHand)?.winners || [];
      if (!takers.includes(this.heroId)) continue;
      const share = Math.floor(event.bounty / takers.length);
      this.bounties += share;
      this.knockouts++;
      this.notify(`You knocked out ${bot.name}. ${dollars(share)} bounty.`, 'good');
    }

    const left = this.remaining;
    if (hero.stack <= 0) {
      // Of those knocked out together, whoever started the hand with more finishes higher.
      this.finish(left + 1 + busted.filter(p => p !== hero && p.startStack > hero.startStack).length);
    } else if (left === 1) {
      this.finish(1);
    }
  }

  finish(place) {
    const { event } = this;
    this.place = place;
    // The winner keeps the bounty on their own head.
    if (place === 1 && event.bounty) this.bounties += event.bounty;
    this.payout = (event.prizes[place - 1] || 0) + this.bounties;
    this.status = 'finished';
  }

  // --------------------------------------------------------- cash game money

  canCashOut() {
    if (this.tournament || this.status === 'finished') return false;
    const { hero } = this;
    return !this.engine.isHandInProgress() || !hero.dealtIn || hero.folded;
  }

  cashOut() {
    if (!this.canCashOut()) return false;
    this.payout = this.hero.stack;
    this.status = 'finished';
    return true;
  }

  /** Buy back in, or top up between hands. */
  addChips(amount) {
    const { hero, event } = this;
    if (this.tournament || this.status === 'finished' || this.engine.isHandInProgress()) return false;
    if (!Number.isInteger(amount) || amount <= 0 || hero.stack + amount > event.max) return false;
    if (hero.stack + amount < event.min) return false;
    hero.stack += amount;
    hero.startStack += amount; // not winnings
    this.invested += amount;
    this.status = 'playing';
    return true;
  }

  // ------------------------------------------------------------------- views

  /** What the player's browser needs to show. */
  view() {
    const { hero, event } = this;
    const view = {
      eventId: event.id,
      kind: event.kind,
      status: this.status,
      invested: this.invested,
      payout: this.payout,
      hands: this.hands,
      notices: this.notices,
      canCashOut: this.canCashOut()
    };
    if (!this.tournament) return view;

    // Chips already in the pot still count for the standings.
    const live = this.engine.isHandInProgress();
    const standings = [
      ...this.engine.getSeatedPlayers().map(p => ({ name: p.name, stack: p.stack + (live ? p.totalBetThisHand : 0), you: p === hero, here: true })),
      ...this.field.map(p => ({ name: p.name, stack: p.stack }))
    ].filter(p => p.stack > 0).sort((a, b) => b.stack - a.stack);
    return {
      ...view,
      remaining: standings.length,
      rank: standings.findIndex(p => p.you) + 1,
      average: Math.round(event.entrants * event.stack / standings.length),
      leaders: standings.slice(0, 5),
      level: this.level + 1,
      next: levels[this.level + 1] || null,
      handsLeft: Math.max(0, event.pace - this.handsAtLevel),
      bounties: this.bounties,
      knockouts: this.knockouts,
      place: this.place
    };
  }

  /** Everything needed to pick the game up between hands if the server restarts. */
  save() {
    const plain = ({ name, type, aiType, stack }) => ({ name, type: type || aiType, stack });
    return {
      event: this.event.id,
      hero: this.hero.stack,
      invested: this.invested,
      hands: this.hands,
      level: this.level,
      handsAtLevel: this.handsAtLevel,
      bounties: this.bounties,
      knockouts: this.knockouts,
      seated: this.bots().filter(p => p.stack > 0).map(plain),
      field: this.field.map(plain)
    };
  }

  /** Rebuild from `save()`. It has been in a browser since, so check all of it. */
  restore(heroId, save) {
    const { event } = this;
    const count = (n, max = 1e12) => {
      if (!Number.isFinite(n) || n < 0 || n > max) throw new Error('Invalid save');
      return n;
    };
    const players = (list, max) => {
      if (!Array.isArray(list) || list.length > max) throw new Error('Invalid save');
      return list.map(p => {
        if (!Object.hasOwn(AI_PROFILES, String(p?.type)) || !(count(p.stack) > 0)) throw new Error('Invalid save');
        return { name: String(p.name).slice(0, 20), type: p.type, stack: p.stack };
      });
    };
    const seated = players(save.seated, event.seats - 1);
    const field = players(save.field, event.entrants || 0);
    const hero = count(save.hero);
    if (hero === 0) throw new Error('Invalid save');
    if (this.tournament && hero + sum(seated, 'stack') + sum(field, 'stack') !== event.entrants * event.stack) {
      throw new Error('Invalid save');
    }

    this.heroId = heroId;
    this.hero.stack = hero;
    this.invested = count(save.invested);
    this.hands = Math.floor(count(save.hands, 1e6));
    this.level = Math.floor(count(save.level, levels.length - 1));
    this.handsAtLevel = Math.floor(count(save.handsAtLevel, 100));
    this.bounties = count(save.bounties, (event.bounty || 0) * (event.entrants || 0));
    this.knockouts = Math.floor(count(save.knockouts, 1000));
    this.field = field;
    for (const player of [...seated, ...field]) this.names.add(player.name);
    for (const player of seated) this.sit(player);
    if (!this.tournament) while (this.engine.getSeatedPlayers().length < event.seats) this.sit(this.cashPlayer());
    else this.applyLevel();
    this.engine.dealerIndex = random(event.seats);
  }
}

module.exports = CampaignSession;
