import { useState } from 'react';
import { findEvent, isOpen, money, rooms, signed, startOf } from './career';

const W = 300, H = 120, LEFT = 4, RIGHT = 8, TOP = 16, BOTTOM = 6;

/**
 * The bankroll after each game, with the next room's price as the line to beat.
 * The scale is logarithmic: doubling $500 is as tall a step as doubling $50,000.
 */
export default function BankrollCurve({ career }) {
  const [hover, setHover] = useState(null);
  const log = career.log.slice(-60);
  // After more than 60 games the first point is the game before, not the start.
  const first = career.log.length > 60 ? career.log[career.log.length - 61] : { bankroll: startOf(career) };
  const points = [first, ...log];
  if (points.length < 2) return <p className="py-3 text-sm leading-relaxed text-gray-400">Your first result will start the line. Every game adds a point.</p>;

  const next = rooms.find(room => !isOpen(career, room));
  const values = points.map(p => Math.max(10, p.bankroll));
  const low = Math.min(...values) * 0.85;
  const high = Math.max(...values, next?.opens || 0) * 1.08;
  const x = i => LEFT + (i / (points.length - 1)) * (W - LEFT - RIGHT);
  const y = v => TOP + (1 - Math.log(v / low) / Math.log(high / low)) * (H - TOP - BOTTOM);
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const at = hover ?? points.length - 1;
  const point = points[at];
  const game = point.event && findEvent(point.event);

  const track = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width * W - LEFT) / (W - LEFT - RIGHT) * (points.length - 1));
    setHover(Math.min(points.length - 1, Math.max(0, i)));
  };

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" onPointerMove={track} onPointerDown={track} onPointerLeave={() => setHover(null)}
        aria-label={`Bankroll after each of the last ${log.length} games, now ${money(career.bankroll)}`}>
        <line x1={LEFT} x2={W - RIGHT} y1={H - BOTTOM} y2={H - BOTTOM} stroke="#37332e" />
        {next && <>
          <line x1={LEFT} x2={W - RIGHT} y1={y(next.opens)} y2={y(next.opens)} stroke="#6b645a" strokeDasharray="3 4" />
          <text x={LEFT} y={y(next.opens) - 5} fill="#aaa49a" fontSize="10">{next.name} opens at {money(next.opens)}</text>
        </>}
        <path d={path} fill="none" stroke="#c9a75f" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} stroke="#6b645a" />}
        <circle cx={x(at)} cy={y(values[at])} r="4.5" fill="#c9a75f" stroke="#171412" strokeWidth="2" />
      </svg>
      <figcaption className="mt-1 flex justify-between gap-3 text-xs tabular-nums text-gray-400">
        <span className="truncate">{game ? `${game.event.kind === 'cash' ? game.room.name : game.event.name}: ${signed(point.payout - point.invested)}` : 'The start'}</span>
        <span className="font-semibold text-ivory">{money(point.bankroll)}</span>
      </figcaption>
    </figure>
  );
}
