import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Card from './Card';
import Chips from './Chips';
import PlayerSeat from './PlayerSeat';
import PreflopBadge from './PreflopBadge';
import { art, tableArt } from '../utils/art';
import { useFelt } from '../utils/feltThemes';

// Room kept clear around the rail so seats never leave the screen.
const INSET = {
  desktop: { top: 78, side: 84, bottom: 50 },
  compact: { top: 50, side: 58, bottom: 32 }
};
const LONGEST = 2.7; // past this shape the table is centred instead of stretched

/** Seat `i` of `count` as a percentage of the table box; seat 0 is bottom centre. */
function seatPosition(i, count) {
  const angle = Math.PI / 2 + (i / count) * 2 * Math.PI;
  return { x: 50 + 50 * Math.cos(angle), y: 50 + 50 * Math.sin(angle) };
}

const isTopSeat = ({ x, y }) => y < 10 && Math.abs(x - 50) < 10;

/** Where a seat's bet lies: on the felt, on the way to the pot. */
function betPosition(i, count, { x, y }, { compact, short }) {
  if (i === 0) return compact ? { x: 33, y: 80 } : { x: 31, y: 80 }; // beside the hero's cards, not under them
  if (short && isTopSeat({ x, y })) return { x: 61, y: 17 }; // shares a row with the pot
  if (count >= 8 && (i === 1 || i === count - 1)) { // clear of the hero's bet and of their own cards
    return { x: 50 + Math.sign(x - 50) * (compact ? 18 : 19), y: compact ? 62 : 67 };
  }
  const pull = 0.31;
  return { x: x + (50 - x) * pull, y: y + (47 - y) * pull };
}

/**
 * Lays the table out in the space beside the coach column, on any device.
 * `compact` shrinks the seats; `short` also shrinks the hero's cards so they
 * clear the board.
 */
function useLayout(ref) {
  const [layout, setLayout] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = ref.current;
      const compact = width < 780 || height < 430;
      const inset = INSET[compact ? 'compact' : 'desktop'];
      const h = Math.max(120, height - inset.top - inset.bottom);
      const w = Math.min(width - inset.side * 2, h * LONGEST);
      setLayout({ compact, short: height < 340, left: (width - w) / 2, top: inset.top, width: w, height: h });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return layout;
}

export default function PokerTable(props) {
  const root = useRef(null);
  const layout = useLayout(root);
  return (
    <div ref={root} className="relative h-full w-full overflow-hidden bg-[#0d0c0b]" style={{
      backgroundImage: `radial-gradient(ellipse 75% 75% at 50% 45%, transparent 30%, rgba(6,5,4,0.85) 100%), url(${art('floor')})`,
      backgroundSize: 'cover', backgroundPosition: 'center'
    }}>
      {layout && <TableTop {...props} layout={layout} />}
    </div>
  );
}

function TableTop({ gameState, playerId, lastAction, handComplete, isTraining = false, felt: ownFelt, sign = 'Poker Trainer', layout }) {
  const { compact, short, left, top, width, height } = layout;
  const chosenFelt = useFelt();
  const felt = ownFelt || chosenFelt;
  const picture = tableArt(width, height, felt);
  const { players = [], communityCards: board = [], state } = gameState;
  const complete = state === 'hand_complete';

  // Seat order with the hero first, so they always sit at the bottom.
  const seats = useMemo(() => {
    const hero = Math.max(0, players.findIndex(p => p.id === playerId));
    return [...players.slice(hero), ...players.slice(0, hero)];
  }, [players, playerId]);

  const hero = players.find(p => p.id === playerId);
  const result = complete ? handComplete : null;
  const topHand = result?.showdown ? result.winners[0] : null;
  const winningCards = topHand?.hand ? new Set(topHand.hand.cards.map(c => c.rank + c.suit)) : null;
  const winners = new Map((result?.winners || []).map(w => [w.playerId, w]));

  const topSeatBet = !complete && seats.some((p, i) => p.bet > 0 && isTopSeat(seatPosition(i, seats.length)));
  const pot = result ? result.pot : gameState.pot;
  const bb = gameState.config?.bigBlind || 2;
  const slot = compact ? 50 : 72;

  return (
    <div className="absolute" style={{ left, top, width, height }}>
      <img src={picture.src} alt="" draggable="false" className="pointer-events-none absolute max-w-none" style={picture.style} />

      {!compact && (
        <div aria-hidden="true" className="absolute left-1/2 whitespace-nowrap text-center font-display font-semibold text-white mix-blend-overlay transition-opacity duration-300"
          style={{
            top: '59%', fontSize: Math.min(width * 0.042, 40), letterSpacing: '0.16em', lineHeight: 1.1,
            opacity: topHand ? 0 : 0.3, transform: 'translateX(-50%) perspective(900px) rotateX(24deg)'
          }}>
          {sign.toUpperCase()}
        </div>
      )}

      {/* On a phone the winning hand is named here instead, the only clear strip of felt */}
      {pot > 0 && !(compact && topHand?.handName) && (
        <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: short && topSeatBet ? '39%' : '50%', top: short ? '17%' : compact ? '20%' : '24%' }}>
          <Chips amount={pot} size={compact ? 24 : 36} piles={compact ? 2 : 4} limit={compact ? 4 : 7} />
        </div>
      )}

      {/* Board, tipped back to lie on the cloth. A phone has no room to push winning cards forward. */}
      <div className="absolute left-1/2 z-10 flex" style={{
        top: short ? '42%' : compact ? '45%' : '45%', gap: compact ? 4 : 8,
        transform: 'translate(-50%, -50%) perspective(900px) rotateX(16deg)'
      }}>
        {[0, 1, 2, 3, 4].map(i => (board[i] ? (
          <Card
            key={board[i].rank + board[i].suit}
            card={board[i]}
            size={compact ? 'md' : 'board'}
            delay={i * 110}
            highlight={!compact && !!winningCards?.has(board[i].rank + board[i].suit)}
            dim={!!winningCards && !winningCards.has(board[i].rank + board[i].suit)}
          />
        ) : (
          <div key={i} style={{
            width: slot, height: slot * 1.4, borderRadius: slot * 0.06,
            border: '1.5px solid rgba(255,255,255,0.13)', background: 'rgba(0,0,0,0.07)'
          }} />
        )))}
      </div>

      {topHand?.handName && (
        <div data-winning-hand className="absolute left-1/2 z-20 -translate-x-1/2 animate-fade-in whitespace-nowrap rounded-[3px] bg-ivory px-4 text-xs font-semibold text-ink shadow-lg lg:py-0.5 lg:text-sm"
          style={{ top: compact ? '20%' : '60%', translate: compact ? '0 -50%' : undefined }}>
          {result.split && result.winners.length > 1 && result.winners.every(w => w.handName === topHand.handName) ? 'Split pot' : topHand.name}: {topHand.handName}
        </div>
      )}

      {seats.map((player, i) => {
        const at = seatPosition(i, seats.length);
        const bet = betPosition(i, seats.length, at, layout);
        return (
          <div key={player.id}>
            {player.bet > 0 && !complete && (
              <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${bet.x}%`, top: `${bet.y}%` }}>
                <div className="animate-chip-toss"><Chips amount={player.bet} size={compact ? 20 : 30} piles={compact ? 1 : 2} limit={5} /></div>
              </div>
            )}
            <PlayerSeat
              player={player}
              x={`${at.x}%`}
              y={`${at.y}%`}
              isHero={player.id === playerId}
              isActive={player.id === gameState.currentPlayerId}
              lastAction={lastAction?.playerId === player.id ? lastAction : null}
              complete={complete}
              winner={winners.get(player.id)}
              winningCards={winningCards}
              compact={compact}
              short={short}
            />
          </div>
        );
      })}

      {isTraining && state === 'preflop' && hero?.holeCards?.length === 2 && !hero.folded && (
        <PreflopBadge cards={hero.holeCards} effectiveBB={Math.round((hero.stack + hero.bet) / bb)} compact={compact} />
      )}
    </div>
  );
}
