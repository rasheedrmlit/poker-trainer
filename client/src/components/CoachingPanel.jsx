import { useState } from 'react';

const QUALITY = {
  optimal: ['Great play', '#4ade80'],
  acceptable: ['Fine, but not the best', '#facc15'],
  suboptimal: ['Could be better', '#fb923c'],
  mistake: ['Mistake', '#f87171']
};
const CONFIDENCE = { high: 'Clear decision', medium: 'Fairly clear', low: 'Close decision' };
const MOVES = {
  fold: ['Fold', '#b93434'], check: ['Check', '#2f6fdd'], call: ['Call', '#1c9a4b'],
  bet: ['Bet', '#d9a92f'], raise: ['Raise', '#d9a92f']
};

/** How often a balanced strategy takes each action here. */
function StrategyMix({ frequencies, played }) {
  const mix = Object.entries(frequencies || {}).filter(([, f]) => f >= 0.02).sort((a, b) => b[1] - a[1]);
  if (mix.length === 0) return null;
  return (
    <div className="my-3">
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {mix.map(([move, f]) => <div key={move} style={{ flexGrow: f, background: MOVES[move]?.[1] }} />)}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-gray-300">
        {mix.map(([move, f]) => (
          <span key={move} className={`flex items-center gap-1.5 ${move === played ? 'font-bold text-white' : ''}`}>
            <span className="h-2 w-2 rounded-full" style={{ background: MOVES[move]?.[1] }} />
            {MOVES[move]?.[0]} {Math.round(f * 100)}%{move === played ? ' (you)' : ''}
          </span>
        ))}
      </div>
    </div>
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

  const [heading, color] = analysis ? QUALITY[analysis.quality] : ['Suggestion', '#d4af37'];
  const math = rec.mathBreakdown;

  return (
    <div aria-live="polite" className="p-3 text-sm leading-relaxed animate-fade-in lg:p-4">
      <div className="font-bold" style={{ color }}>{heading}</div>
      <p className="mt-1 font-semibold lg:text-base leading-snug text-white">{analysis ? analysis.feedback : rec.plainAction}</p>
      <StrategyMix frequencies={rec.frequencies} played={analysis?.playerAction} />
      {!analysis && rec.confidence && <p className="mb-1 text-xs text-gray-400">{CONFIDENCE[rec.confidence]}</p>}
      <p className="text-gray-300">{rec.reasoning}</p>

      {expanded ? (
        <div className="mt-2 space-y-2 text-gray-400 animate-fade-in">
          {math && <p><span className="font-semibold text-gray-200">The math. </span>{math}</p>}
          <p><span className="font-semibold text-gray-200">Why it matters. </span>{rec.whyItMatters}</p>
          {tip && <p><span className="font-semibold text-gray-200">At this table. </span>{tip}</p>}
        </div>
      ) : (
        <button onClick={() => setExpanded(true)} className="mt-2 text-xs font-semibold text-blue-400 hover:text-blue-300">
          {math ? 'Show the math and why' : 'Show why'}
        </button>
      )}
    </div>
  );
}
