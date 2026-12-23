import { useEffect, useMemo, useRef, useState } from 'react';
import Card from './Card';
import Chips from './Chips';
import PlayerSeat from './PlayerSeat';
import PreflopBadge from './PreflopBadge';

// Room kept clear around the table so seats on the rail never leave the screen.
const INSET = {
  desktop: { top: 74, right: 92, bottom: 44, left: 92 },
  mobile: { top: 40, right: 56, bottom: 32, left: 56 }
};

/** Seat `i` of `count` as a percentage of the table box; seat 0 is bottom centre. */
function seatPosition(i, count) {
  const angle = Math.PI / 2 + (i / count) * 2 * Math.PI;
  return { x: 50 + 50 * Math.cos(angle), y: 50 + 50 * Math.sin(angle) };
}

const isTopSeat = ({ x, y }) => y < 10 && Math.abs(x - 50) < 10;

/** Where a seat's bet lies: on the felt, on the way to the pot. */
function betPosition(i, { x, y }, short) {
  if (i === 0) return { x: 34, y: 80 }; // beside the hero's cards, not under them
  if (short && isTopSeat({ x, y })) return { x: 57, y: 15 }; // shares a row with the pot
  const pull = 0.3;
  return { x: x + (50 - x) * pull, y: y + (47 - y) * pull };
}

const OVAL = '50% / 50%';

function Felt({ compact }) {
  return (
    <div className="absolute inset-0" style={{
      borderRadius: OVAL,
      padding: compact ? 7 : 16,
      background: `linear-gradient(175deg, color-mix(in srgb, var(--rail-light, #8b6914) 85%, white) 0%, var(--rail, #5c3a1e) 22%,
        color-mix(in srgb, var(--rail, #5c3a1e) 45%, black) 70%, var(--rail, #5c3a1e) 100%)`,
      boxShadow: '0 24px 60px rgba(0,0,0,0.75), inset 0 2px 3px rgba(255,255,255,0.35), inset 0 -4px 8px rgba(0,0,0,0.5)'
    }}>
      <div className="relative h-full w-full" style={{
        borderRadius: OVAL,
        background: 'radial-gradient(ellipse at 50% 38%, var(--felt-light, #2a7a42) 0%, var(--felt, #1a5c2e) 48%, var(--felt-dark, #0f3d1e) 100%)',
        boxShadow: `0 0 0 ${compact ? 2 : 3}px rgba(0,0,0,0.55), inset 0 8px 36px rgba(0,0,0,0.55)`
      }}>
        {/* Cloth weave */}
        <div className="absolute inset-0" style={{
          borderRadius: OVAL, opacity: 0.07,
          backgroundImage: 'repeating-linear-gradient(45deg, #fff 0 1px, transparent 1px 3px), repeating-linear-gradient(-45deg, #000 0 1px, transparent 1px 3px)'
        }} />
        {/* Betting line */}
        <div className="absolute" style={{
          inset: compact ? '13% 9%' : '14% 10%',
          borderRadius: OVAL,
          border: '1.5px solid color-mix(in srgb, var(--felt-accent, #d4af37) 32%, transparent)'
        }} />
      </div>
    </div>
  );
}

/**
 * Measures the space beside the coach column, on any device. `compact` shrinks
 * the seats; `short` also shrinks the hero's cards so they clear the board.
 */
function useTableSize(ref) {
  const [size, setSize] = useState(() => ({
    compact: window.innerWidth < 1100 || window.innerHeight < 500,
    short: window.innerHeight < 440
  }));
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const compact = width < 780 || height < 430;
      const short = height < 340;
      setSize(old => (old.compact === compact && old.short === short ? old : { compact, short }));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export default function PokerTable({ gameState, playerId, lastAction, handComplete, isTraining = false }) {
  const root = useRef(null);
  const { compact, short } = useTableSize(root);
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
  const boardSize = compact ? 'md' : 'board';
  const slot = compact ? 48 : 58;

  return (
    <div ref={root} className="relative h-full w-full overflow-hidden" style={{
      background: 'radial-gradient(ellipse at 50% 40%, #232838 0%, #11141d 55%, #07080c 100%)'
    }}>
      <div className="absolute" style={INSET[compact ? 'mobile' : 'desktop']}>
        <Felt compact={compact} />

        {/* Pot */}
        {pot > 0 && (
          <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: short && topSeatBet ? '43%' : '50%', top: short ? '15%' : compact ? '21%' : '27%' }}>
            <Chips amount={pot} size={compact ? 16 : 22} limit={7} />
          </div>
        )}

        {/* Board */}
        <div className="absolute left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2" style={{ top: short ? '40%' : compact ? '45%' : '46%', gap: compact ? 4 : 7 }}>
          {[0, 1, 2, 3, 4].map(i => (board[i] ? (
            <Card
              key={board[i].rank + board[i].suit}
              card={board[i]}
              size={boardSize}
              delay={i * 110}
              highlight={!!winningCards?.has(board[i].rank + board[i].suit)}
              dim={!!winningCards && !winningCards.has(board[i].rank + board[i].suit)}
            />
          ) : (
            <div key={i} style={{
              width: slot, height: slot * 1.4, borderRadius: slot * 0.12,
              border: '1px solid rgba(255,255,255,0.07)', background: 'rgba(0,0,0,0.1)'
            }} />
          )))}
        </div>

        {topHand?.handName && (
          <div className="absolute left-1/2 z-20 -translate-x-1/2 animate-fade-in whitespace-nowrap rounded-full bg-gold px-3 py-0.5 text-xs font-black text-black shadow-lg"
            style={{ top: compact ? '60%' : '58%' }}>
            {topHand.name}: {topHand.handName}
          </div>
        )}

        {seats.map((player, i) => {
          const at = seatPosition(i, seats.length);
          const bet = betPosition(i, at, short);
          return (
            <div key={player.id}>
              {player.bet > 0 && !complete && (
                <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${bet.x}%`, top: `${bet.y}%` }}>
                  <div className="animate-chip-toss"><Chips amount={player.bet} size={compact ? 13 : 18} limit={4} /></div>
                </div>
              )}
              <PlayerSeat
                player={player}
                x={at.x}
                y={at.y}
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
    </div>
  );
}
