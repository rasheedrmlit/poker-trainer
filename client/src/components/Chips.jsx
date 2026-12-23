import { formatChips } from '../utils/cards';
import { art } from '../utils/art';

const DENOMINATIONS = [1000, 500, 100, 25, 5, 1, 0.5];
// Measured from the render: picture height, and how far a chip rises above the one below.
const HEIGHT = 208 / 256;
const LIFT = 0.0722;

/** Splits an amount into piles, one per denomination, largest first. */
function toPiles(amount, maxPiles, maxChips) {
  const piles = [];
  let left = amount;
  for (const value of DENOMINATIONS) {
    const count = Math.floor(left / value + 1e-9);
    if (count === 0) continue;
    left -= count * value;
    piles.push({ value, count: Math.min(count, maxChips) });
    if (piles.length === maxPiles) break;
  }
  return piles;
}

function Pile({ value, count, size }) {
  const lift = size * LIFT;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size * HEIGHT + lift * (count - 1) }}>
      {Array.from({ length: count }, (_, i) => (
        <img
          key={i}
          src={art(`chip-${value}`)}
          alt=""
          draggable="false"
          className="absolute max-w-none"
          style={{
            width: size, bottom: i * lift,
            left: ((i * 7 + value) % 5 - 2) * size * 0.012, // nobody stacks perfectly
            filter: i === 0 ? `drop-shadow(0 ${size * 0.06}px ${size * 0.06}px rgba(0,0,0,0.55))` : undefined
          }}
        />
      ))}
    </div>
  );
}

/** Chips worth `amount`, piled by denomination, with the value alongside. */
export default function Chips({ amount, size = 30, piles = 2, limit = 6 }) {
  return (
    <div className="flex items-center" style={{ gap: size * 0.2 }}>
      <div className="flex items-end">
        {toPiles(amount, piles, limit).map((pile, i) => (
          <div key={pile.value} style={{ marginLeft: i ? -size * 0.06 : 0 }}><Pile {...pile} size={size} /></div>
        ))}
      </div>
      <span className="rounded-[3px] bg-black/50 font-semibold tabular-nums text-ivory"
        style={{ fontSize: Math.max(10, size * 0.42), lineHeight: 1.5, padding: `0 ${size * 0.24}px` }}>
        {formatChips(amount)}
      </span>
    </div>
  );
}
