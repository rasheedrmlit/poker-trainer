import { art } from '../utils/art';

// Width in px; everything else scales from it.
const WIDTHS = { xs: 30, sm: 38, md: 50, board: 72, lg: 64, xl: 88 };
const SUIT_NAMES = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };
const RANK_NAMES = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten' };

/** Fetch the deck up front, so no card is dealt blank. */
export function preloadDeck() {
  for (const suit of 'shdc') {
    for (const rank of '23456789TJQKA') {
      for (const kind of ['card', 'mini']) new Image().src = art(`${kind}-${rank}${suit}`);
    }
  }
}

/**
 * A playing card. Small ones carry only a large corner index, like a casino's
 * magnum-index deck. `highlight` pushes a card in the winning hand up towards
 * the pot, as a dealer would; `dim` leaves one back.
 */
export default function Card({ card, size = 'md', faceDown = false, delay = 0, highlight = false, dim = false }) {
  const w = WIDTHS[size] || WIDTHS.md;
  const hidden = faceDown || !card;
  const picture = hidden ? 'card-back' : `${w < 45 ? 'mini' : 'card'}-${card.rank}${card.suit}`;
  return (
    <div
      className="flex-shrink-0 animate-deal"
      role="img"
      aria-label={hidden ? 'Face-down card' : `${RANK_NAMES[card.rank] || card.rank} of ${SUIT_NAMES[card.suit]}`}
      style={{
        width: w,
        height: Math.round(w * 1.4),
        borderRadius: Math.max(2.5, w * 0.06),
        background: `#fff url(${art(picture)}) center / 100% 100%`,
        boxShadow: `0 0 0 0.5px rgba(0,0,0,0.35), 0 1px 1px rgba(0,0,0,0.4), 0 ${w * 0.05}px ${w * 0.11}px rgba(0,0,0,0.4)`,
        translate: highlight ? `0 ${-Math.round(w * 0.14)}px` : undefined,
        filter: dim ? 'brightness(0.72)' : undefined,
        transition: 'filter 0.3s, translate 0.3s',
        animationDelay: `${delay}ms`
      }}
    />
  );
}
