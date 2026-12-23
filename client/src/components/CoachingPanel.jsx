import { useState } from 'react';

const QUALITY = {
  optimal: ['Great play', '#6fd6a0'],
  acceptable: ['Fine, but not the best', '#e2bd6b'],
  suboptimal: ['Could be better', '#f0a062'],
  mistake: ['Mistake', '#f08080']
};
const CONFIDENCE = { high: 'Clear decision', medium: 'Fairly clear', low: 'Close decision' };
const MOVES = {
  fold: ['Fold', '#8b93a7'], check: ['Check', '#3f9f70'], call: ['Call', '#3f9f70'],
  bet: ['Bet', '#e2bd6b'], raise: ['Raise', '#e2bd6b']
};

/** How often a balanced strategy takes each action here. */
function StrategyMix({ frequencies, played }) {
  const mix = Object.entries(frequencies || {}).filter(([, f]) => f >= 0.02).sort((a, b) => b[1] - a[1]);
  if (mix.length === 0) return null;
  return (
    <dl className="my-3 space-y-1.5 lg:my-4 lg:space-y-2">
      {mix.map(([move, f]) => (
        <div key={move} className="grid grid-cols-[3rem_1fr_2.5rem] items-center gap-2 text-xs lg:text-sm">
          <dt className={move === played ? 'font-bold text-ivory' : 'text-gray-300'}>{MOVES[move]?.[0]}</dt>
          <dd className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${f * 100}%`, background: MOVES[move]?.[1] }} />
          </dd>
          <dd className="text-right font-semibold tabular-nums text-ivory">{Math.round(f * 100)}%</dd>
        </div>
      ))}
      {played && <p className="text-xs text-gray-400">You chose to {played === 'allin' ? 'go all in' : played}.</p>}
    </dl>
  );
}

export default function CoachingPanel({ coaching }) {
  const [expanded, setExpanded] = useState(false);
  const analysis = coaching?.analysis;
  const rec = coaching?.recommendation || coaching?.suggestion?.recommendation;
  const tip = coaching?.tip || coaching?.suggestion?.tip;
  if (!rec) {
    return (
      <p className="p-4 text-sm leading-relaxed text-gray-400">
        On your turn, press Hint for advice before you act. After each decision, your feedback shows up here.
      </p>
    );
  }

  const [heading, color] = analysis ? QUALITY[analysis.quality] : ['Suggestion', '#e2bd6b'];
  const math = rec.mathBreakdown;

  return (
    <div aria-live="polite" className="p-3 text-sm leading-relaxed animate-fade-in lg:p-4">
      <div className="flex items-center gap-2 text-xs font-semibold lg:text-sm" style={{ color }}>
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />{heading}
      </div>
      <p className="mt-1.5 font-display text-lg font-semibold leading-snug text-ivory lg:text-[22px]">{analysis ? analysis.feedback : rec.plainAction}</p>
      <StrategyMix frequencies={rec.frequencies} played={analysis?.playerAction} />
      {!analysis && rec.confidence && <p className="mb-1 text-xs text-gray-400">{CONFIDENCE[rec.confidence]}</p>}
      <p className="text-gray-300">{rec.reasoning}</p>

      {expanded ? (
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-gray-300 animate-fade-in">
          {math && <p><span className="font-semibold text-ivory">The math. </span>{math}</p>}
          <p><span className="font-semibold text-ivory">Why it matters. </span>{rec.whyItMatters}</p>
          {tip && <p><span className="font-semibold text-ivory">At this table. </span>{tip}</p>}
        </div>
      ) : (
        <button onClick={() => setExpanded(true)} className="mt-2 text-xs font-semibold text-gold underline decoration-gold/40 underline-offset-4 hover:decoration-gold">
          {math ? 'Show the math and why' : 'Show why'}
        </button>
      )}
    </div>
  );
}
