const PATHS = {
  s: 'M50 4C40 24 8 40 8 64c0 13 10 21 21 21 7 0 13-3 17-8-1 9-5 15-13 19h34c-8-4-12-10-13-19 4 5 10 8 17 8 11 0 21-8 21-21C92 40 60 24 50 4Z',
  h: 'M50 95C40 78 6 58 6 33 6 17 17 7 30 7c9 0 16 5 20 14C54 12 61 7 70 7c13 0 24 10 24 26 0 25-34 45-44 62Z',
  d: 'M50 3C61 21 72 36 86 50 72 64 61 79 50 97 39 79 28 64 14 50 28 36 39 21 50 3Z',
  c: 'M50 5c-13 0-22 9-22 21 0 7 3 13 8 17-3-1-6-2-9-2C15 41 6 50 6 62s9 21 21 21c8 0 15-4 19-11-1 11-5 19-13 24h34c-8-5-12-13-13-24 4 7 11 11 19 11 12 0 21-9 21-21s-9-21-21-21c-3 0-6 1-9 2 5-4 8-10 8-17C72 14 63 5 50 5Z'
};

/** A suit pip, drawn rather than typed so it looks the same on every device. */
export default function Suit({ suit, size = '1em', style, className }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} fill="currentColor" aria-hidden="true" className={className} style={style}>
      <path d={PATHS[suit]} />
    </svg>
  );
}
