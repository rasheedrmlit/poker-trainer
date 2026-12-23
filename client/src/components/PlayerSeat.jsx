import Card from './Card';
import OpponentHUD from './OpponentHUD';
import { art } from '../utils/art';
import { formatChips, formatNet } from '../utils/cards';

const ACTIONS = { fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All in' };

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
  const actionLabel = ACTIONS[lastAction?.type];
  const isWinning = card => winningCards?.has(card.rank + card.suit);
  const lit = !!winner || isActive;

  return (
    <div className="absolute z-20" style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}>
      {showCards && (
        <div
          className="absolute left-1/2 flex justify-center"
          style={{
            bottom: isHero && !compact ? 'calc(100% + 3px)' : `calc(100% - ${compact ? 10 : 12}px)`,
            transform: 'translateX(-50%)',
            gap: isHero ? 4 : 0,
            filter: out ? 'brightness(0.55)' : undefined
          }}
        >
          {[0, 1].map(i => (
            <div key={faceUp ? cards[i].rank + cards[i].suit : i}
              style={{ transform: `rotate(${(i ? 1 : -1) * (isHero ? 1.5 : 3)}deg)`, transformOrigin: '50% 120%' }}>
              <Card
                card={cards[i]}
                faceDown={!faceUp}
                size={cardSize}
                delay={i * 60}
                highlight={!compact && !!winner && faceUp && isWinning(cards[i])}
                dim={compact && !!winner && !!winningCards && !isWinning(cards[i])}
              />
            </div>
          ))}
        </div>
      )}

      {actionLabel && !complete && (
        <div className="absolute left-1/2 z-30 -translate-x-1/2" style={{ bottom: '100%', marginBottom: isHero ? (short ? 63 : compact ? 83 : 130) : 6 }}>
          <div className={`animate-fade-in whitespace-nowrap rounded-[3px] bg-ivory px-2.5 font-semibold tabular-nums text-ink ${compact ? 'text-[10px] leading-[18px]' : 'text-xs leading-6'}`}
            style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.5)' }}>
            {actionLabel}{lastAction.amount ? ` ${formatChips(lastAction.amount)}` : ''}
          </div>
        </div>
      )}

      <div
        className={`relative text-center ${compact ? 'min-w-[74px] px-2 py-[3px]' : 'min-w-[118px] px-3 py-1.5'}`}
        style={{
          borderRadius: 4,
          background: lit ? 'linear-gradient(180deg, #f4ecd8, #ddcfae)' : 'linear-gradient(180deg, #211e1b, #131110)',
          boxShadow: `inset 0 0 0 1px ${lit ? '#fff8e6' : 'rgba(201,167,95,0.55)'}, 0 3px 8px rgba(0,0,0,0.55)`,
          filter: out && !isHero ? 'brightness(0.62)' : undefined,
          transition: 'filter 0.3s, background 0.3s'
        }}
      >
        <div className={`truncate font-medium leading-tight ${compact ? 'max-w-[84px] text-[10px]' : 'max-w-[120px] text-xs'} ${lit ? 'text-[#4a3f2a]' : 'text-ivory/75'}`}>
          {player.name}
        </div>
        <div className={`font-semibold leading-tight tabular-nums ${compact ? 'text-[11px]' : 'text-[15px]'} ${lit ? 'text-[#1a1510]' : 'text-ivory'}`}>
          {!player.connected ? 'Away'
            : !player.dealtIn ? 'Next hand'
              : player.allIn && !complete ? 'All in'
                : formatChips(player.stack)}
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
          <div className={`animate-fade-in rounded-[3px] bg-black/75 px-2 font-semibold tabular-nums ${compact ? 'text-[10px]' : 'text-xs leading-5'} ${player.net > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
            {formatNet(player.net)}
          </div>
        ) : !isHero && !out && !complete && <OpponentHUD stats={player.stats} compact={compact} />}
      </div>
    </div>
  );
}
