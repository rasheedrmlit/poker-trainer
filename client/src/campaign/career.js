// The player's career. It lives in this browser; the server only runs the games.
import { useSyncExternalStore } from 'react';
import data from '../../../shared/campaign.json';

export const { rooms, bankroll: START, loan: LOAN, repayAt: REPAY_AT, levels } = data;
const KEY = 'poker_career';
const events = new Map(rooms.flatMap(room => room.events.map(event => [event.id, { room, event }])));
export const findEvent = id => events.get(id);
export const buyInOf = event => (event.kind === 'cash' ? event.min : event.buyIn);
const CHEAPEST = Math.min(...rooms.flatMap(r => r.events.map(buyInOf)));

export const money = (n) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const signed = n => (n > 0 ? '+' : '') + money(n);
export function ordinal(n) {
  const tens = n % 100;
  return n + (tens > 10 && tens < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
}

// ---------------------------------------------------------------- the store

const isCareer = c => c?.v === 1 && Number.isFinite(c.bankroll) && c.bankroll >= 0
  && Array.isArray(c.opened) && Array.isArray(c.log) && c.trophies && typeof c.trophies === 'object';

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return isCareer(saved) ? saved : null;
  } catch { return null; }
}

let career = read();
const listeners = new Set();
const announce = () => listeners.forEach(notify => notify());

function write(next) {
  career = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  announce();
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY) { career = read(); announce(); } // played in another tab
});

export const getCareer = () => career;
/** What a career began with; the first ones began with $500 and did not say so. */
export const startOf = c => c.start ?? 500;
export function useCareer() {
  return useSyncExternalStore((notify) => { listeners.add(notify); return () => listeners.delete(notify); }, getCareer);
}

/** Start from nothing but the starting bankroll, replacing any earlier career. */
export function beginCareer() {
  write({
    v: 1, started: Date.now(), start: START, bankroll: START, peak: START, debt: 0, loans: 0, hands: 0,
    opened: [rooms[0].id], trophies: {}, log: [], active: null, result: null
  });
}

/** A career as text, for carrying it to another device. */
export function exportCareer() {
  const bytes = new TextEncoder().encode(JSON.stringify({ ...career, active: null, result: null }));
  return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
}

export function importCareer(code) {
  try {
    const bytes = Uint8Array.from(atob(code.replace(/\s/g, '')), c => c.charCodeAt(0));
    const next = JSON.parse(new TextDecoder().decode(bytes));
    if (!isCareer(next)) return false;
    write({ ...next, active: null, result: null });
    return true;
  } catch { return false; }
}

// ------------------------------------------------------------------- doors

export const isOpen = (c, room) => c.opened.includes(room.id);
export const tournamentOf = room => room.events.find(e => e.kind === 'tournament' && !e.duel);

/** Winning a room's tournament opens the next one, whatever your bankroll. */
export function wayIn(room) {
  const before = rooms[rooms.indexOf(room) - 1];
  return before ? { bankroll: room.opens, event: tournamentOf(before) } : null;
}

const doorsToOpen = c => rooms.filter((room) => {
  if (isOpen(c, room)) return false;
  const way = wayIn(room);
  return c.peak >= way.bankroll || c.trophies[way.event.id];
});

/** Not enough left for the smallest game, and nothing in play. */
export const isBroke = c => !c.active && c.bankroll < CHEAPEST;

export function borrow() {
  if (!career || !isBroke(career)) return;
  write({ ...career, bankroll: career.bankroll + LOAN, debt: career.debt + LOAN, loans: career.loans + 1 });
}

// ------------------------------------------------------------------- games

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!res.ok) throw Object.assign(new Error(`Server answered ${res.status}`), { status: res.status });
  return res.json();
}

/** Pay the buy-in and take a seat. Returns the table id. */
export async function enter(event, buyIn, name) {
  if (!career || career.active || buyIn > career.bankroll) throw new Error('Cannot enter');
  const seat = await post('/api/campaign/start', { eventId: event.id, buyIn, name });
  write({
    ...career,
    bankroll: career.bankroll - buyIn,
    result: null,
    active: { ...seat, event: event.id, invested: buyIn, before: career.bankroll, save: null }
  });
  return seat.tableId;
}

/**
 * The server no longer has our table, most likely because it restarted. Set the
 * game up again from the last save. Returns the new table id, or null if there
 * was nothing to carry on with, in which case the money has been settled.
 */
export async function recover(name) {
  const { active } = career;
  const { save, invested } = active;
  const cancel = () => settle({ payout: invested, invested, hands: 0, cancelled: true });
  if (!save) cancel(); // it never got going, so the buy-in comes back
  else if (save.hero <= 0) settle({ payout: save.bounties || 0, invested, hands: save.hands });
  else {
    try {
      const seat = await post('/api/campaign/resume', { save, name });
      write({ ...career, active: { ...active, ...seat } });
      return seat.tableId;
    } catch (err) {
      if (err.status !== 400) throw err; // the server is busy or away: try again later
      cancel();
    }
  }
  return null;
}

export function keepSave({ tableId, save }) {
  if (career?.active?.tableId === tableId) write({ ...career, active: { ...career.active, save } });
}

/** Follow what the server reports about the game being played. */
export function follow(tableId, view) {
  const active = career?.active;
  if (!active || active.tableId !== tableId) return;
  if (view.invested > active.invested) {
    const more = view.invested - active.invested;
    write({ ...career, bankroll: career.bankroll - more, active: { ...active, invested: view.invested } });
  }
  if (view.status === 'finished') settle(view);
}

/** Walk away from a tournament. Only bounties already won are paid. */
export function forfeit() {
  const { save, invested } = career.active;
  settle({ payout: save?.bounties || 0, invested, hands: save?.hands || 0, forfeited: true });
}

function settle({ payout, invested, hands, place = null, bounties = 0, knockouts = 0, cancelled = false, forfeited = false }) {
  const { active } = career;
  const won = place === 1;
  const next = { ...career, active: null, hands: career.hands + hands, bankroll: career.bankroll + payout };
  next.peak = Math.max(next.peak, next.bankroll);
  if (won) next.trophies = { ...next.trophies, [active.event]: (next.trophies[active.event] || 0) + 1 };

  let repaid = 0;
  if (next.debt && next.bankroll >= REPAY_AT) {
    repaid = Math.min(next.debt, next.bankroll - LOAN);
    next.bankroll -= repaid;
    next.debt -= repaid;
  }
  const opened = doorsToOpen(next).map(room => room.id);
  next.opened = [...next.opened, ...opened];
  if (!cancelled) {
    next.log = [...next.log, { at: Date.now(), event: active.event, invested, payout, place, hands, bankroll: next.bankroll }].slice(-300);
  }
  next.result = {
    event: active.event, invested, payout, place, bounties, knockouts, hands, cancelled, forfeited, opened, repaid,
    before: active.before, after: next.bankroll
  };
  write(next);
}

export const dismissResult = () => write({ ...career, result: null });
