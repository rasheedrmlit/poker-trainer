import Card from './Card';
import OpponentHUD from './OpponentHUD';
import { art } from '../utils/art';
import { formatChips, formatNet } from '../utils/cards';

const ACTIONS = {
  fold: ['Fold', '#3a4050', '#e8e3d6'],
  check: ['Check', '#2b5da8', '#fff'],
  call: ['Call', '#1c7a4a', '#fff'],
  bet: ['Bet', '#e2bd6b', '#1b1406'],
  raise: ['Raise', '#e2bd6b', '#1b1406'],
  allin: ['All in', '#b3242f', '#fff']
};

/** One seat. The nameplate is centred on (x, y); cards rise from behind it. */
export default function PlayerSeat({
  player, x, y, isHero, isActive, lastAction, complete = false, winner = null, winningCards = null, compact = false, short = false
}) {
  const out = player.folded || !player.dealtIn;
  const cardSize = isHero ? (short ? 'md' : compact ? 'lg' : 'xl') : (compact ? 'xs' : 'sm');
  const cards = player.holeCards || [];
  const faceUp = cards.length === 2;
  const showCards = faceUp ? (isHero || complete) : !out && !complete;
  const puck = player.isDealer ? 'dealer' : player.isSB ? 'sb' : player.isBB ? 'bb' : null;
  const [actionLabel, actionBg, actionInk] = ACTIONS[lastAction?.type] || [];
  const isWinning = card => winningCards?.has(card.rank + card.suit);
  const medal = isHero ? 'hero' : player.isAI ? player.aiType : 'guest';
  const medalSize = compact ? 34 : 54;
  const lit = winner || isActive;

  return (
    <div className="absolute z-20" style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}>
      {showCards && (
        <div
          className="absolute left-1/2 flex justify-center"
          style={{
            bottom: isHero ? 'calc(100% - 12px)' : compact ? 'calc(100% - 12px)' : 'calc(100% - 16px)',
            transform: 'translateX(-50%)',
            gap: isHero ? 4 : 0,
            opacity: out ? 0.5 : 1
          }}
        >
          {[0, 1].map(i => (
            <div key={faceUp ? cards[i].rank + cards[i].suit : i}
              style={{ transform: `rotate(${(i ? 1 : -1) * (isHero ? 2.5 : 5)}deg)`, transformOrigin: '50% 120%' }}>
              <Card
                card={cards[i]}
                faceDown={!faceUp}
                size={cardSize}
                delay={i * 60}
                highlight={!!winner && faceUp && isWinning(cards[i])}
              />
            </div>
          ))}
        </div>
      )}

      {actionLabel && !complete && (
        <div className="absolute left-1/2 z-30 -translate-x-1/2" style={{ bottom: '100%', marginBottom: isHero ? (short ? 62 : compact ? 84 : 106) : 6 }}>
          <div className={`animate-fade-in whitespace-nowrap rounded-full px-2.5 font-semibold tabular-nums ${compact ? 'text-[10px] leading-[18px]' : 'text-xs leading-6'}`}
            style={{ background: actionBg, color: actionInk, boxShadow: '0 3px 10px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.25)' }}>
            {actionLabel}{lastAction.amount ? ` ${formatChips(lastAction.amount)}` : ''}
          </div>
        </div>
      )}

      <div className="relative flex items-center" style={{ filter: out && !isHero ? 'brightness(0.5) saturate(0.45)' : undefined, transition: 'filter 0.3s' }}>
        <img src={art(`medal-${medal}`)} alt="" draggable="false" className={`relative z-10 max-w-none rounded-full ${isActive ? 'animate-glow' : ''}`}
          style={{
            width: medalSize, height: medalSize,
            boxShadow: winner ? '0 0 0 2px #ffe3a1, 0 0 26px 4px rgba(255,214,130,0.75)' : '0 4px 10px rgba(0,0,0,0.6)'
          }} />
        <div
          className="min-w-0"
          style={{
            marginLeft: -medalSize * 0.36,
            padding: compact ? `2px 10px 2px ${medalSize * 0.36 + 5}px` : `5px 16px 5px ${medalSize * 0.36 + 9}px`,
            borderRadius: compact ? 8 : 11,
            background: 'linear-gradient(180deg, #232835 0%, #12151d 60%, #0c0e14 100%)',
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 1px ${lit ? '#e2bd6b' : 'rgba(0,0,0,0.6)'}, 0 6px 16px rgba(0,0,0,0.55)`
          }}
        >
          <div className={`truncate font-medium leading-tight ${compact ? 'max-w-[62px] text-[10px]' : 'max-w-[96px] text-xs'} ${isHero ? 'text-gold' : 'text-ivory/80'}`}>
            {player.name}
          </div>
          <div className={`font-bold leading-tight tabular-nums ${compact ? 'text-[11px]' : 'text-[15px]'} ${player.allIn && !complete ? 'text-red-400' : 'text-ivory'}`}>
            {!player.connected ? 'Away'
              : !player.dealtIn ? 'Next hand'
                : player.allIn && !complete ? 'All in'
                  : formatChips(player.stack)}
          </div>
        </div>

        {puck && (
          <img src={art(`button-${puck}`)} draggable="false" className="absolute z-20 max-w-none"
            alt={{ dealer: 'Dealer button', sb: 'Small blind', bb: 'Big blind' }[puck]}
            title={{ dealer: 'Dealer button', sb: 'Small blind', bb: 'Big blind' }[puck]}
            style={{
              width: compact ? 20 : 28, top: compact ? -9 : -12, right: compact ? -8 : -11,
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))'
            }} />
        )}
      </div>

      <div className="absolute left-1/2 top-full z-20 -translate-x-1/2 whitespace-nowrap" style={{ marginTop: compact ? -1 : 0 }}>
        {complete && player.net !== 0 ? (
          <div className={`animate-fade-in rounded-full bg-black/75 px-2 font-bold tabular-nums ${compact ? 'text-[10px]' : 'text-xs leading-5'} ${player.net > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
            {formatNet(player.net)}
          </div>
        ) : !isHero && !out && !complete && <OpponentHUD stats={player.stats} compact={compact} />}
      </div>
    </div>
  );
}
