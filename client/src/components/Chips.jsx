import { formatChips } from '../utils/cards';

const DENOMINATIONS = [
  [1000, '#d4a72c', '#8f6c12'],
  [500, '#7c3aed', '#4c1d95'],
  [100, '#27272a', '#09090b'],
  [25, '#15803d', '#0d4f27'],
  [5, '#dc2626', '#861616'],
  [1, '#e5e7eb', '#9ca3af'],
  [0.5, '#60a5fa', '#2563eb']
];

function toChips(amount, limit) {
  const chips = [];
  let left = amount;
  for (const [value, face, edge] of DENOMINATIONS) {
    while (left >= value && chips.length < limit) {
      chips.push({ face, edge });
      left -= value;
    }
  }
  return chips;
}

/** A small stack of casino chips worth `amount`, with its value alongside. */
export default function Chips({ amount, size = 18, limit = 5, label = true }) {
  const chips = toChips(amount, limit);
  const lift = size * 0.2;
  const height = size * 0.62 + lift * chips.length;
  return (
    <div className="flex items-center gap-1.5">
      <svg width={size} height={height} aria-hidden="true" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))' }}>
        {chips.map((chip, i) => {
          const cy = height - size * 0.31 - lift * (i + 1);
          const rx = size / 2 - 0.5;
          const ry = size * 0.28;
          return (
            <g key={i}>
              <ellipse cx={size / 2} cy={cy + lift} rx={rx} ry={ry} fill={chip.edge} />
              <rect x={0.5} y={cy} width={rx * 2} height={lift} fill={chip.edge} />
              <ellipse cx={size / 2} cy={cy} rx={rx} ry={ry} fill={chip.face} />
              <ellipse cx={size / 2} cy={cy} rx={rx * 0.8} ry={ry * 0.8} fill="none"
                stroke={chip.face === '#e5e7eb' ? '#6b7280' : '#fff'} strokeOpacity={0.75}
                strokeWidth={size * 0.07} strokeDasharray={`${size * 0.16} ${size * 0.2}`} />
            </g>
          );
        })}
      </svg>
      {label && (
        <span className="rounded-full bg-black/55 px-2 py-0.5 font-bold tabular-nums text-white" style={{ fontSize: size * 0.68, lineHeight: 1.3 }}>
          {formatChips(amount)}
        </span>
      )}
    </div>
  );
}
