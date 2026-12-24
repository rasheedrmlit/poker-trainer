import { useState, useEffect } from 'react';
import Card from './Card';
import Icon from './Icon';
import { formatChips, formatNet } from '../utils/cards';

const gradeColors = {
  'A+': 'text-green-300', 'A': 'text-green-400',
  'B+': 'text-yellow-300', 'B': 'text-yellow-400',
  'C': 'text-orange-400', 'D': 'text-red-400', 'F': 'text-red-500'
};

const gradeEmojis = {
  'A+': 'Excellent!', 'A': 'Great play!',
  'B+': 'Good job!', 'B': 'Solid.',
  'C': 'Room to improve.', 'D': 'Needs work.', 'F': 'Big mistakes found.'
};

/**
 * `autoDeal` is how many seconds to wait before the next hand, or null to wait
 * for the player. `footer` replaces the deal button altogether.
 */
export default function HandComplete({ data, playerId, onGetAnalysis, analysis, onNextHand, autoDeal = null, footer = null }) {
  const [showStreets, setShowStreets] = useState(false);
  const [showImprovements, setShowImprovements] = useState(false);
  const [countdown, setCountdown] = useState(footer ? null : autoDeal);

  const myWinner = data.winners?.find(w => w.playerId === playerId);
  const isWinner = !!myWinner;
  const me = data.players?.find(p => p.id === playerId);
  const title = isWinner
    ? `You win ${formatChips(myWinner.amount)}`
    : me?.folded ? 'You folded' : me ? 'You lost this one' : 'Hand complete';

  // Auto-request analysis when hand completes
  useEffect(() => {
    if (!analysis) {
      const timer = setTimeout(() => onGetAnalysis(), 300);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (footer || countdown === null) return;
    if (countdown <= 0) {
      onNextHand();
      return;
    }
    const timer = setTimeout(() => setCountdown(prev => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, footer, onNextHand]);

  return (
    <div className="px-3 pt-3 animate-fade-in lg:px-4 lg:pt-4">

        {/* Result Banner */}
        <div className="text-center mb-4">
          <div className={`font-display text-2xl font-semibold lg:text-[32px] lg:leading-tight ${isWinner ? 'text-gold' : 'text-ivory'}`}>
            {title}
          </div>
          {isWinner && (
            <div className="mt-1 flex items-center justify-center gap-3 text-sm">
              <span className="text-gray-400">Stack: {formatChips(myWinner.stackBefore)}</span>
              <span className="text-gold font-bold">→</span>
              <span className="text-white font-bold">{formatChips(myWinner.stackAfter)}</span>
              <span className={`text-xs ${myWinner.netGain < 0 ? 'text-red-400' : 'text-green-400'}`}>({formatNet(myWinner.netGain)})</span>
            </div>
          )}
          {!isWinner && me && me.net !== 0 && (
            <p className="text-gray-300 text-sm mt-1">{formatNet(me.net)} this hand</p>
          )}
        </div>

        {/* Winners */}
        {data.winners?.map((w, i) => (
          <div key={i} className="flex items-center gap-3 mb-3 rounded-xl border border-gold/25 bg-white/[0.04] p-3">
            <div className="flex gap-1">
              {w.holeCards?.map((c, j) => (
                <Card key={j} card={c} size="sm" />
              ))}
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-white">{w.name}</div>
              {w.handName && <div className="text-sm text-gray-200">{w.handName}</div>}
            </div>
            <div className="text-gold font-bold text-sm">+{formatChips(w.amount)}</div>
          </div>
        ))}

        {/* Showdown cards */}
        {data.showdown && data.players && (
          <div className="mt-2 pt-2 border-t border-gray-700/50">
            <div className="mb-2 text-sm font-semibold text-gray-300">Other hands</div>
            <div className="space-y-1.5">
              {data.players.filter(p => !p.folded && !data.winners?.some(w => w.playerId === p.id)).map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex gap-0.5">
                    {p.holeCards?.map((c, j) => (
                      <Card key={j} card={c} size="sm" />
                    ))}
                  </div>
                  <span className="text-sm text-gray-200">{p.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========== COACHING ANALYSIS ========== */}
        {analysis ? (
          <div className="mt-4 pt-4 border-t border-gray-600">
            {/* Grade + Summary */}
            <div className="flex items-start gap-3 mb-3">
              <div className="text-center">
                <div className={`font-display text-5xl font-semibold leading-none ${gradeColors[analysis.overallGrade] || 'text-gray-200'}`}>
                  {analysis.overallGrade}
                </div>
                <div className="mt-1 text-xs text-gray-400">Grade</div>
              </div>
              <div className="flex-1">
                <div className="text-base font-bold text-white mb-1">
                  {gradeEmojis[analysis.overallGrade] || 'Review'}
                </div>
                {analysis.summary && (
                  <p className="text-sm text-gray-100 leading-relaxed">{analysis.summary}</p>
                )}
              </div>
            </div>

            {/* Key Mistakes (shown prominently) */}
            {analysis.keyMistakes?.length > 0 && (
              <div className="mb-3 rounded-xl bg-[#331a18] p-3">
                <div className="mb-1 text-sm font-semibold text-red-200">Key mistakes</div>
                <div className="space-y-1.5">
                  {analysis.keyMistakes.map((m, i) => (
                    <p key={i} className="text-sm text-red-100 leading-relaxed">{m}</p>
                  ))}
                </div>
              </div>
            )}

            {/* Street-by-Street Breakdown (expandable) */}
            {analysis.streetBreakdown?.length > 0 && (
              <div className="mb-3">
                <button
                  onClick={() => setShowStreets(!showStreets)}
                  className="w-full flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2.5 hover:bg-white/10"
                >
                  <span className="text-sm text-white font-bold">Street by street</span>
                  <Icon name="chevron" size={16} className={`text-gray-300 transition-transform ${showStreets ? 'rotate-90' : ''}`} />
                </button>

                {showStreets && (
                  <div className="mt-2 space-y-3 animate-fade-in">
                    {analysis.streetBreakdown.map((street, i) => (
                      <div key={i} className="bg-gray-800/40 rounded-xl p-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-bold text-gold">{street.streetName}</span>
                          {street.handStrengthDesc && (
                            <span className="text-xs text-gray-200">{street.handStrengthDesc}</span>
                          )}
                        </div>

                        {/* Community cards for this street */}
                        {street.communityCards?.length > 0 && (
                          <div className="flex gap-1 mb-2">
                            {street.communityCards.map((c, j) => (
                              <Card key={j} card={c} size="xs" />
                            ))}
                          </div>
                        )}

                        {/* Actions taken */}
                        <div className="space-y-1">
                          {street.actions.map((a, j) => (
                            <div key={j} className="text-sm text-white flex items-center gap-2">
                              <span className="text-gray-300 font-semibold">You:</span>
                              <span>{a}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Action-by-action grades */}
            {analysis.actions?.length > 0 && (
              <div className="mb-3">
                <div className="mb-2 text-sm font-semibold text-gray-300">Your decisions</div>
                <div className="space-y-1.5">
                  {analysis.actions.map((a, i) => {
                    const scoreColor = a.score >= 0.8 ? 'text-green-300' : a.score >= 0.5 ? 'text-yellow-300' : a.score >= 0.3 ? 'text-orange-300' : 'text-red-300';
                    const scoreLabel = a.score >= 0.8 ? 'Good' : a.score >= 0.5 ? 'Okay' : a.score >= 0.3 ? 'Weak' : 'Mistake';
                    return (
                      <div key={i} className="rounded-lg bg-white/[0.04] px-3 py-2">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-sm text-white font-semibold">
                            {a.streetName || ''}: {a.action}
                          </span>
                          <span className={`text-xs font-bold ${scoreColor}`}>{scoreLabel}</span>
                        </div>
                        {a.feedback && (
                          <p className="text-sm text-gray-100 leading-relaxed">{a.feedback}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Improvements (expandable) */}
            {analysis.improvements?.length > 0 && (
              <div className="mb-3">
                <button
                  onClick={() => setShowImprovements(!showImprovements)}
                  className="w-full flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2.5 hover:bg-white/10"
                >
                  <span className="text-sm font-semibold text-ivory">What to do differently</span>
                  <Icon name="chevron" size={16} className={`text-gray-300 transition-transform ${showImprovements ? 'rotate-90' : ''}`} />
                </button>

                {showImprovements && (
                  <div className="mt-2 px-3 animate-fade-in">
                    <div className="space-y-2">
                      {analysis.improvements.map((imp, i) => (
                        <p key={i} className="text-sm text-gray-300 leading-relaxed">{imp}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 pt-4 border-t border-gray-700 text-center">
            <div className="text-white text-sm animate-pulse-soft">Analyzing your play...</div>
          </div>
        )}

        {/* ========== DEAL NEXT HAND ========== */}
        <div className="mt-4 sticky bottom-0 py-3 bg-[#151311]">
          {footer || (countdown === null ? (
            <>
              <button
                onClick={onNextHand}
                className="btn btn-gold w-full py-3 text-base"
              >
                Deal next hand
              </button>
            </>
          ) : (
            <div className="text-center">
              <p className="text-gray-300 text-sm">
                Next hand in <span className="text-gold font-bold">{countdown ?? 0}s</span>
              </p>
              <button
                onClick={onNextHand}
                className="btn btn-slate mt-2 w-full py-2.5 text-sm"
              >
                Deal now
              </button>
            </div>
          ))}
        </div>
    </div>
  );
}
