import { useState } from 'react';
import Icon from './Icon';
import { getPreflopStrength, getDeepStackStrength } from '../utils/preflopStrength';

export default function PreflopBadge({ cards, effectiveBB = 100, compact = false }) {
  const [expanded, setExpanded] = useState(false);

  if (!cards || cards.length < 2) return null;

  const isDeep = effectiveBB >= 150;
  const data = isDeep
    ? getDeepStackStrength(cards[0], cards[1])
    : getPreflopStrength(cards[0], cards[1]);
  if (!data) return null;

  const { key, winEquity, tierLabel, description, deepBonus } = data;

  // Compact: over the empty board, details opening down. Otherwise: on the open
  // felt between the board and the hero, details opening up.
  const posStyle = {
    position: 'absolute', zIndex: 30, left: '50%', transform: 'translateX(-50%)',
    display: 'flex', alignItems: 'center',
    ...(compact ? { flexDirection: 'column', top: '38%' } : { flexDirection: 'column-reverse', bottom: '30%' })
  };

  return (
    <div style={posStyle} className="animate-fade-in" onClick={() => setExpanded(!expanded)}>
      <div
        className="flex items-center gap-1.5 rounded cursor-pointer select-none shadow-lg"
        style={{
          backgroundColor: 'rgba(16,14,12,0.82)',
          border: '1px solid rgba(201,167,95,0.35)',
          padding: compact ? '2px 8px' : '4px 12px',
        }}
      >
        <span style={{ color: '#f3ecdc', fontSize: compact ? 10 : 13, fontWeight: 600 }}>
          {winEquity.toFixed(1)}%
        </span>

        {!compact && (
          <>
            <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: 500 }}>{key}</span>
            <span style={{ color: '#d9c08a', fontSize: 12, fontWeight: 500 }}>
              {tierLabel}
            </span>
            {isDeep && <span style={{ color: '#d9c08a', fontSize: 11, fontWeight: 700 }}>Deep</span>}
            <Icon name="chevron" size={13} className={`text-gray-400 transition-transform ${expanded ? '-rotate-90' : ''}`} />
          </>
        )}
      </div>

      {expanded && (
        <div
          className="animate-slide-up"
          style={{
            margin: '6px 0',
            width: 'max-content',
            borderRadius: 5,
            padding: '10px 14px',
            fontSize: 12,
            lineHeight: 1.5,
            maxWidth: compact ? 220 : 300,
            backgroundColor: 'rgba(24,21,18,0.97)',
            border: '1px solid rgba(201,167,95,0.35)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}
        >
          <p style={{ color: '#fff', fontWeight: 700, fontSize: 11, marginBottom: 4 }}>{key} — {tierLabel}</p>
          <p style={{ color: '#e5e7eb', fontSize: 11 }}>{description}</p>
          <p style={{ color: '#9ca3af', fontSize: 10, marginTop: 4 }}>
            Wins ~<strong style={{ color: '#fff' }}>{winEquity.toFixed(1)}%</strong> heads-up all-in.
            {winEquity >= 70 && ' A premium hand.'}
            {winEquity >= 60 && winEquity < 70 && ' Strong favorite.'}
            {winEquity >= 50 && winEquity < 60 && ' Slight edge — play matters.'}
            {winEquity < 50 && ' Underdog — be selective.'}
          </p>
          {isDeep && deepBonus > 0 && (
            <p style={{ color: '#fca5a5', fontSize: 9, marginTop: 4 }}>
              Deep-stack bonus: more playable at {effectiveBB} BB.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
