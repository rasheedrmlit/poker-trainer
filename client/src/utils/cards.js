const SUIT_SYMBOLS = { h: '\u2665', d: '\u2666', c: '\u2663', s: '\u2660' };
const SUIT_COLORS = { h: '#c4122a', d: '#c4122a', c: '#15151a', s: '#15151a' };
const SUIT_NAMES = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };

export function formatCard(card) {
  if (!card) return '';
  return `${card.rank}${SUIT_SYMBOLS[card.suit]}`;
}

export function getSuitColor(suit) {
  return SUIT_COLORS[suit] || '#000';
}

export function getSuitSymbol(suit) {
  return SUIT_SYMBOLS[suit] || '';
}

// Tournament chips are not dollars, so they are shown without the sign.
let sign = '$';
export const showChipsAsMoney = (yes) => { sign = yes ? '$' : ''; };
export const chipSign = () => sign;

export function formatChips(amount) {
  const n = amount || 0;
  const short = (value, unit) => `${sign}${+value.toFixed(value < 10 ? 2 : 1)}${unit}`;
  if (n >= 1e6) return short(n / 1e6, 'M');
  if (n >= 1e5) return short(n / 1e3, 'K');
  return sign + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2));
}

/** Signed amount, e.g. +$12 or -$4. */
export function formatNet(amount) {
  const direction = amount > 0 ? '+' : amount < 0 ? '-' : '';
  return direction + formatChips(Math.abs(amount || 0));
}

export function getPositionColor(position) {
  const colors = {
    BTN: '#d4af37',
    SB: '#9ca3af',
    BB: '#6b7280',
    UTG: '#ef4444',
    MP: '#3b82f6',
    CO: '#22c55e'
  };
  return colors[position] || '#9ca3af';
}
