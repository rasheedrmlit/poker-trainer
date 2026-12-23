/** A run of wins or losses, once it is long enough to mention. */
export default function StreakBadge({ winStreak, loseStreak }) {
  if (winStreak < 2 && loseStreak < 3) return null;
  const winning = winStreak >= 2;
  return (
    <span className={`animate-fade-in rounded-full border px-2 text-[11px] font-semibold leading-5 ${winning ? 'border-gold/40 text-gold' : 'border-white/15 text-gray-400'}`}>
      {winning ? `${winStreak} wins in a row` : `${loseStreak} losses in a row`}
    </span>
  );
}
