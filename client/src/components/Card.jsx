import Suit from './Suit';
import { getSuitColor } from '../utils/cards';

// Width in px; everything else scales from it.
const WIDTHS = { xs: 30, sm: 38, md: 50, board: 66, lg: 64, xl: 80 };
const SUIT_NAMES = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };
const RANK_NAMES = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten' };

const SPADE = 'M50 4C40 24 8 40 8 64c0 13 10 21 21 21 7 0 13-3 17-8-1 9-5 15-13 19h34c-8-4-12-10-13-19 4 5 10 8 17 8 11 0 21-8 21-21C92 40 60 24 50 4Z';
const BACK = `url("data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8d1f2d"/><stop offset="1" stop-color="#560f1a"/></linearGradient>
    <pattern id="p" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M10 0L20 10 10 20 0 10Z" fill="none" stroke="#e9c98a" stroke-opacity=".5" stroke-width="1.6"/>
      <circle cx="10" cy="10" r="2.2" fill="#e9c98a" fill-opacity=".6"/>
    </pattern>
  </defs>
  <rect width="200" height="280" fill="#f7f2e6"/>
  <rect x="11" y="11" width="178" height="258" rx="9" fill="url(#g)"/>
  <rect x="20" y="20" width="160" height="240" rx="5" fill="url(#p)" stroke="#e9c98a" stroke-width="2.5"/>
  <path d="M100 82L148 140 100 198 52 140Z" fill="#6b1522" stroke="#e9c98a" stroke-width="4"/>
  <path d="${SPADE}" transform="translate(76 114) scale(.48 .5)" fill="#e9c98a"/>
</svg>`)}")`;

/**
 * Playing card with a jumbo index, readable at a glance at every size.
 * `highlight` lifts a card in the winning hand; `dim` pushes one back.
 */
export default function Card({ card, size = 'md', faceDown = false, delay = 0, highlight = false, dim = false }) {
  const w = WIDTHS[size] || WIDTHS.md;
  const frame = {
    width: w,
    height: Math.round(w * 1.4),
    borderRadius: Math.max(3, w * 0.09),
    animationDelay: `${delay}ms`
  };
  // A light lower edge gives the card thickness; two shadows seat it on the cloth.
  const shadow = `0 ${Math.max(1, w * 0.018)}px 0 #cfc7b4, 0 ${w * 0.04}px ${w * 0.06}px rgba(0,0,0,0.45), 0 ${w * 0.12}px ${w * 0.26}px rgba(0,0,0,0.4)`;

  if (faceDown || !card) {
    return (
      <div className="flex-shrink-0 animate-deal" aria-label="Face-down card" role="img"
        style={{ ...frame, backgroundImage: BACK, backgroundSize: '100% 100%', boxShadow: shadow }} />
    );
  }

  const rank = card.rank === 'T' ? '10' : card.rank;
  return (
    <div
      className="relative flex-shrink-0 overflow-hidden animate-deal"
      role="img"
      aria-label={`${RANK_NAMES[card.rank] || card.rank} of ${SUIT_NAMES[card.suit]}`}
      style={{
        ...frame,
        color: getSuitColor(card.suit),
        background: 'linear-gradient(160deg, #fffefb 0%, #faf6ec 60%, #ece5d5 100%)',
        boxShadow: highlight ? `0 0 0 ${Math.max(1.5, w * 0.035)}px #f0cd7c, 0 0 ${w * 0.4}px rgba(240,205,124,0.55), ${shadow}` : shadow,
        filter: dim ? 'brightness(0.5) saturate(0.7)' : undefined,
        transition: 'filter 0.3s, box-shadow 0.3s'
      }}
    >
      <div className="absolute flex select-none flex-col items-center font-card" style={{ top: w * 0.03, left: w * 0.07, width: w * 0.4 }}>
        <span style={{ fontSize: w * (rank === '10' ? 0.58 : 0.62), lineHeight: `${w * 0.6}px`, letterSpacing: rank === '10' ? '-0.03em' : 0 }}>{rank}</span>
        <Suit suit={card.suit} size={w * 0.27} />
      </div>
      <Suit suit={card.suit} size={w * 0.56} style={{ position: 'absolute', right: w * 0.06, bottom: w * 0.07 }} />
    </div>
  );
}
