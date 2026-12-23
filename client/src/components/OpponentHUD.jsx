const MIN_HANDS = 8; // fewer than this says nothing about how someone plays

/** What this opponent has actually done so far: VPIP / PFR / aggression. */
export default function OpponentHUD({ stats, compact = false }) {
  if (!stats || stats.handsPlayed < MIN_HANDS) return null;
  const items = [
    ['VPIP', stats.vpip, stats.vpip > 35 ? '#f87171' : stats.vpip > 20 ? '#facc15' : '#4ade80'],
    ['PFR', stats.pfr, stats.pfr > 20 ? '#f87171' : stats.pfr > 10 ? '#facc15' : '#4ade80'],
    ['AF', stats.aggression.toFixed(1), stats.aggression > 2.5 ? '#f87171' : stats.aggression > 1 ? '#facc15' : '#60a5fa']
  ];
  return (
    <div
      className="flex justify-center gap-1 rounded-md bg-black/65 px-1.5 tabular-nums font-bold"
      style={{ fontSize: compact ? 8 : 10, lineHeight: 1.6 }}
      title={`Over ${stats.handsPlayed} hands: plays ${stats.vpip}%, raises ${stats.pfr}%, aggression ${stats.aggression}, folds to ${stats.foldToBet}% of bets after the flop`}
    >
      {items.map(([label, value, color]) => (
        <span key={label} style={{ color }} aria-label={`${label} ${value}`}>{value}</span>
      ))}
    </div>
  );
}
