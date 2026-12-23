import Card from './Card';
import OpponentHUD from './OpponentHUD';
import { formatChips, formatNet } from '../utils/cards';

const AVATAR_COLORS = {
  gto_bot: '#3b82f6',
  aggro_pro: '#dc2626',
  nit_reg: '#64748b',
  loose_rec: '#d97706',
  elite_hybrid: '#7c3aed',
  maniac: '#ea580c',
  rock: '#57534e',
  trappy: '#059669',
  calling_station: '#db2777',
  lag_shark: '#9333ea',
};

const ACTION_STYLES = {
  fold: ['Fold', 'bg-gray-600 text-gray-100'],
  check: ['Check', 'bg-blue-600 text-white'],
  call: ['Call', 'bg-green-600 text-white'],
  bet: ['Bet', 'bg-yellow-400 text-black'],
  raise: ['Raise', 'bg-yellow-400 text-black'],
  allin: ['All in', 'bg-red-600 text-white'],
};

const getInitials = name => name.replace(/^The /, '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

/** One seat. The nameplate is centred on (x, y); cards rise from behind it. */
export default function PlayerSeat({
  player, x, y, isHero, isActive, lastAction, complete = false, winner = null, winningCards = null, compact = false, short = false
}) {
  const out = player.folded || !player.dealtIn;
  const cardSize = isHero ? (short ? 'md' : compact ? 'lg' : 'xl') : (compact ? 'xs' : 'sm');
  const cards = player.holeCards || [];
  const faceUp = cards.length === 2;
  const showCards = faceUp ? (isHero || complete) : !out && !complete;
  const badge = player.isDealer ? 'D' : player.isSB ? 'SB' : player.isBB ? 'BB' : null;
  const [actionLabel, actionClass] = ACTION_STYLES[lastAction?.type] || [];
  const isWinning = card => winningCards?.has(card.rank + card.suit);
  const accent = isHero ? '#d4af37' : player.isAI ? AVATAR_COLORS[player.aiType] || '#64748b' : '#0891b2';

  return (
    <div className="absolute z-20" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}>
      {showCards && (
        <div
          className="absolute left-1/2 flex justify-center"
          style={{
            bottom: isHero ? 'calc(100% - 6px)' : 'calc(100% - 10px)',
            transform: 'translateX(-50%)',
            gap: isHero ? 4 : 2,
            opacity: out ? 0.45 : 1
          }}
        >
          {[0, 1].map(i => (
            <Card
              key={faceUp ? cards[i].rank + cards[i].suit : i}
              card={cards[i]}
              faceDown={!faceUp}
              size={cardSize}
              delay={i * 60}
              highlight={!!winner && faceUp && isWinning(cards[i])}
            />
          ))}
        </div>
      )}

      {actionLabel && !complete && (
        <div className="absolute left-1/2 -translate-x-1/2 z-30" style={{ bottom: '100%', marginBottom: isHero ? (short ? 63 : compact ? 84 : 101) : 4 }}>
          <div className={`animate-fade-in whitespace-nowrap rounded-full px-2.5 py-0.5 font-bold shadow-lg ${compact ? 'text-[10px]' : 'text-xs'} ${actionClass}`}>
            {actionLabel}{lastAction.amount ? ` ${formatChips(lastAction.amount)}` : ''}
          </div>
        </div>
      )}

      <div
        className={`relative flex items-center rounded-full ${isActive ? 'animate-glow' : ''}`}
        style={{
          gap: compact ? 4 : 8,
          padding: compact ? '2px 9px 2px 2px' : '4px 14px 4px 4px',
          background: 'linear-gradient(180deg, #262b36 0%, #12151c 100%)',
          boxShadow: winner
            ? '0 0 0 2px #f5cf5b, 0 0 24px rgba(245,207,91,0.6)'
            : isActive ? undefined : '0 0 0 1px rgba(255,255,255,0.12), 0 4px 12px rgba(0,0,0,0.5)',
          outline: isActive ? '2px solid #f5cf5b' : 'none',
          filter: out && !isHero ? 'brightness(0.55) saturate(0.5)' : undefined,
          transition: 'filter 0.3s, box-shadow 0.3s'
        }}
      >
        <div
          className="flex shrink-0 items-center justify-center rounded-full font-black text-white"
          style={{
            width: compact ? 24 : 34, height: compact ? 24 : 34, fontSize: compact ? 9 : 12,
            background: `radial-gradient(circle at 35% 25%, color-mix(in srgb, ${accent} 70%, white), ${accent} 60%, color-mix(in srgb, ${accent} 70%, black))`
          }}
        >
          {getInitials(player.name)}
        </div>
        <div className="min-w-0 leading-tight">
          <div className={`truncate font-semibold ${compact ? 'max-w-[62px] text-[10px]' : 'max-w-[92px] text-xs'} ${isHero ? 'text-gold' : 'text-gray-100'}`}>
            {player.name}
          </div>
          <div className={`font-bold tabular-nums ${compact ? 'text-[10px]' : 'text-[13px]'} ${player.allIn && !complete ? 'text-red-400' : 'text-gray-300'}`}>
            {!player.connected ? 'Away'
              : !player.dealtIn ? 'Next hand'
                : player.allIn && !complete ? 'All in'
                  : formatChips(player.stack)}
          </div>
        </div>

        {badge && (
          <div
            className="absolute flex items-center justify-center rounded-full font-black"
            style={{
              top: compact ? -7 : -8, right: compact ? -5 : -6,
              width: compact ? 16 : 21, height: compact ? 16 : 21, fontSize: compact ? 7 : 9,
              background: badge === 'D' ? 'radial-gradient(circle at 35% 30%, #fff, #e4dfd0)' : '#334155',
              color: badge === 'D' ? '#111' : '#e2e8f0',
              boxShadow: '0 0 0 1.5px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.5)'
            }}
            title={{ D: 'Dealer button', SB: 'Small blind', BB: 'Big blind' }[badge]}
          >
            {badge}
          </div>
        )}
      </div>

      <div className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap" style={{ marginTop: 3 }}>
        {complete && player.net !== 0 ? (
          <div className={`animate-fade-in rounded-full bg-black/70 px-2 font-bold tabular-nums ${compact ? 'text-[9px]' : 'text-xs'} ${player.net > 0 ? 'text-green-400' : 'text-red-400'}`}>
            {formatNet(player.net)}
          </div>
        ) : !isHero && !out && !complete && <OpponentHUD stats={player.stats} compact={compact} />}
      </div>
    </div>
  );
}
