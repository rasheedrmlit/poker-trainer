import { getSuitColor, getSuitSymbol } from '../utils/cards';

// Width in px; everything else scales from it.
const WIDTHS = { xs: 28, sm: 36, md: 48, board: 58, lg: 62, xl: 74 };
const SUIT_NAMES = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };
const RANK_NAMES = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten' };

/**
 * Playing card with a large index, readable at a glance at every size.
 * `highlight` lifts a card in the winning hand; `dim` pushes one back.
 */
export default function Card({ card, size = 'md', faceDown = false, delay = 0, highlight = false, dim = false }) {
  const w = WIDTHS[size] || WIDTHS.md;
  const frame = {
    width: w,
    height: Math.round(w * 1.4),
    borderRadius: Math.max(3, w * 0.12),
    animationDelay: `${delay}ms`
  };

  if (faceDown || !card) {
    return (
      <div className="flex-shrink-0 animate-deal" aria-label="Face-down card" role="img" style={{
        ...frame,
        padding: Math.max(2, w * 0.07),
        background: '#f4f1e8',
        boxShadow: '0 2px 6px rgba(0,0,0,0.45)'
      }}>
        <div style={{
          width: '100%', height: '100%',
          borderRadius: Math.max(2, w * 0.07),
          backgroundColor: '#7f1d2b',
          backgroundImage: `
            radial-gradient(circle at 50% 50%, rgba(212,175,55,0.55) 0 ${w * 0.1}px, transparent ${w * 0.11}px),
            repeating-linear-gradient(45deg, rgba(255,255,255,0.13) 0 1px, transparent 1px ${Math.max(4, w * 0.12)}px),
            repeating-linear-gradient(-45deg, rgba(255,255,255,0.13) 0 1px, transparent 1px ${Math.max(4, w * 0.12)}px)`,
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.25)'
        }} />
      </div>
    );
  }

  const suit = getSuitSymbol(card.suit);
  return (
    <div
      className="flex-shrink-0 animate-deal"
      role="img"
      aria-label={`${RANK_NAMES[card.rank] || card.rank} of ${SUIT_NAMES[card.suit]}`}
      style={{
        ...frame,
        position: 'relative',
        overflow: 'hidden',
        color: getSuitColor(card.suit),
        background: 'linear-gradient(165deg, #ffffff 0%, #fbfaf6 55%, #ebe8df 100%)',
        boxShadow: highlight
          ? '0 0 0 2px #f5cf5b, 0 4px 14px rgba(245,207,91,0.45)'
          : '0 0 0 0.5px rgba(0,0,0,0.25), 0 3px 8px rgba(0,0,0,0.4)',
        filter: dim ? 'brightness(0.55)' : undefined,
        transition: 'filter 0.3s, box-shadow 0.3s'
      }}
    >
      <div className="absolute select-none font-black" style={{
        top: w * 0.05, left: w * 0.08, fontSize: w * 0.5, lineHeight: 1, letterSpacing: '-0.06em'
      }}>
        {card.rank === 'T' ? '10' : card.rank}
      </div>
      <div className="absolute select-none" style={{ top: w * 0.54, left: w * 0.09, fontSize: w * 0.28, lineHeight: 1 }}>
        {suit}
      </div>
      <div className="absolute select-none" style={{ right: w * 0.04, bottom: -w * 0.02, fontSize: w * 0.66, lineHeight: 1 }}>
        {suit}
      </div>
    </div>
  );
}
