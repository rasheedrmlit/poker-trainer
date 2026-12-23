import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatChips } from '../utils/cards';
import { useIsMobile } from '../hooks/useIsMobile';

const BUTTONS = {
  fold: 'linear-gradient(180deg, #b93434, #8f2020)',
  check: 'linear-gradient(180deg, #2f6fdd, #1f52b0)',
  call: 'linear-gradient(180deg, #1c9a4b, #127236)',
  raise: 'linear-gradient(180deg, #ecc14a, #c4951c)'
};

const PRESETS = [
  { label: 'Min', size: 'min' },
  { label: '⅓ pot', size: 1 / 3 },
  { label: '½ pot', size: 0.5 },
  { label: '¾ pot', size: 0.75 },
  { label: 'Pot', size: 1 },
  { label: 'All in', size: 'max' }
];

function ActionButton({ kind, label, detail, hotkey, onClick, compact }) {
  return (
    <button
      onClick={onClick}
      aria-keyshortcuts={hotkey}
      className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl font-bold transition-transform active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      style={{
        height: compact ? 36 : 54,
        fontSize: compact ? 13 : 17,
        background: BUTTONS[kind],
        color: kind === 'raise' ? '#17130a' : '#fff',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 3px 10px rgba(0,0,0,0.35)'
      }}
    >
      <span>{label}</span>
      {detail && <span className="tabular-nums">{detail}</span>}
      {!compact && <kbd className="hidden rounded bg-black/20 px-1.5 text-[11px] font-semibold opacity-70 lg:inline">{hotkey}</kbd>}
    </button>
  );
}

export default function ActionBar({
  gameState, isMyTurn, myPlayer, onAction, onGetSuggestion, showCoaching, onToggleCoaching
}) {
  const compact = useIsMobile();
  const [raising, setRaising] = useState(false);
  const [amount, setAmount] = useState(0);
  const [draft, setDraft] = useState(null); // text being typed, before it is clamped

  const options = useMemo(() => {
    if (!isMyTurn || !myPlayer) return null;
    const toCall = Math.max(0, gameState.currentBet - myPlayer.bet);
    const max = myPlayer.stack + myPlayer.bet;
    return {
      toCall,
      callAmount: Math.min(toCall, myPlayer.stack),
      callIsAllIn: toCall >= myPlayer.stack,
      canRaise: myPlayer.canRaise,
      min: Math.min(gameState.minRaiseTo, max),
      max,
      // Chips in the middle once we have called; pot-sized bets build on this.
      potAfterCall: gameState.pot + toCall,
      opening: gameState.currentBet === 0
    };
  }, [isMyTurn, myPlayer, gameState]);

  // Every decision starts with the panel closed at the minimum size.
  const decision = isMyTurn ? `${gameState.handNumber}:${gameState.actionHistory.length}` : null;
  useEffect(() => {
    setRaising(false);
    setDraft(null);
    if (options) setAmount(options.min);
  }, [decision]);

  const clamp = useCallback(value => Math.min(options.max, Math.max(options.min, value)), [options]);

  const presetAmount = (size) => {
    if (size === 'min') return options.min;
    if (size === 'max') return options.max;
    const unit = gameState.config?.chipUnit || 1;
    return clamp(Math.round((gameState.currentBet + options.potAfterCall * size) / unit) * unit);
  };

  const commitDraft = () => {
    const value = parseFloat(draft);
    const next = Number.isFinite(value) ? clamp(value) : amount;
    setAmount(next);
    setDraft(null);
    return next;
  };

  const act = useCallback((action) => {
    setRaising(false);
    onAction(action);
  }, [onAction]);

  const pressRaise = () => {
    // With nothing to choose between, the button simply shoves.
    if (options.min >= options.max) act({ type: 'allin' });
    else if (!raising) setRaising(true);
    else {
      const to = draft === null ? amount : commitDraft();
      act(to >= options.max ? { type: 'allin' } : { type: 'raise', amount: to });
    }
  };

  const pressCall = () => act({ type: options.toCall === 0 ? 'check' : 'call' });

  useEffect(() => {
    if (!options) return;
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input[type=text], input[type=number], textarea')) return;
      const key = e.key.toLowerCase();
      if (key === 'f') act({ type: 'fold' });
      else if (key === 'c') pressCall();
      else if (key === 'r' && options.canRaise) pressRaise();
      else if (key === 'h') onGetSuggestion();
      else if (key === 'escape') setRaising(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shell = {
    background: 'linear-gradient(180deg, #171a23, #0c0e14)',
    borderTop: '1px solid rgba(255,255,255,0.08)'
  };

  if (!options) {
    const status = gameState.state === 'waiting' ? 'Waiting for another player to join'
      : gameState.state === 'hand_complete' ? 'Hand complete'
        : myPlayer && !myPlayer.dealtIn ? 'You will be dealt in next hand'
          : myPlayer?.folded ? 'You folded' : 'Waiting for the other players';
    return (
      <div className="safe-bottom z-30" style={shell}>
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4" style={{ height: compact ? 44 : 70 }}>
          <span className="text-sm text-gray-400">{status}</span>
          <button
            onClick={onToggleCoaching}
            aria-pressed={showCoaching}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${showCoaching ? 'bg-gold/20 text-gold' : 'bg-gray-800 text-gray-400'}`}
          >
            Coach {showCoaching ? 'on' : 'off'}
          </button>
        </div>
      </div>
    );
  }

  const unit = gameState.config?.chipUnit || 1;
  const filled = options.max > options.min ? ((amount - options.min) / (options.max - options.min)) * 100 : 100;
  const noun = options.opening ? 'Bet' : 'Raise to';
  const shoveOnly = options.min >= options.max;

  return (
    <div className="safe-bottom z-30" style={shell}>
      {raising && options.canRaise && (
        <div className={`mx-auto flex max-w-4xl flex-wrap items-center gap-x-3 gap-y-2 px-3 animate-slide-up ${compact ? 'pt-1.5' : 'pt-3'}`}>
          <div className="flex gap-1">
            {PRESETS.map(p => {
              const value = presetAmount(p.size);
              return (
                <button
                  key={p.label}
                  onClick={() => { setDraft(null); setAmount(value); }}
                  className={`rounded-lg px-2 font-semibold active:scale-95 ${compact ? 'h-8 text-[11px]' : 'h-9 px-3 text-xs'} ${
                    value === amount ? 'bg-gold text-black' : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <input
            type="range"
            aria-label={`${noun} amount`}
            min={options.min}
            max={options.max}
            step={unit}
            value={amount}
            onChange={(e) => { setDraft(null); setAmount(parseFloat(e.target.value)); }}
            className="h-2 min-w-[100px] flex-1 appearance-none rounded-full"
            style={{ background: `linear-gradient(90deg, #d4af37 ${filled}%, #374151 ${filled}%)` }}
          />
          <label className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Exact amount"
              value={draft ?? amount}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => draft !== null && commitDraft()}
              onKeyDown={(e) => { if (e.key === 'Enter') pressRaise(); if (e.key === 'Escape') setRaising(false); }}
              className={`w-24 rounded-lg border border-gray-600 bg-gray-900 pl-6 pr-2 text-right font-bold tabular-nums text-white outline-none focus:border-gold ${compact ? 'h-8 text-sm' : 'h-9'}`}
            />
          </label>
        </div>
      )}

      <div className="mx-auto flex max-w-4xl px-3" style={{ gap: compact ? 6 : 10, paddingTop: compact ? 5 : 10, paddingBottom: compact ? 3 : 6 }}>
        <button
          onClick={onGetSuggestion}
          title="Get coaching hint (H)"
          className="shrink-0 rounded-xl border border-gold/40 bg-gold/10 font-bold text-gold active:scale-95"
          style={{ height: compact ? 36 : 54, padding: compact ? '0 12px' : '0 18px', fontSize: compact ? 12 : 14 }}
        >
          Hint
        </button>
        <ActionButton compact={compact} kind="fold" label="Fold" hotkey="F" onClick={() => act({ type: 'fold' })} />
        {options.toCall === 0
          ? <ActionButton compact={compact} kind="check" label="Check" hotkey="C" onClick={pressCall} />
          : <ActionButton compact={compact} kind="call" label={options.callIsAllIn ? 'Call all in' : 'Call'}
              detail={formatChips(options.callAmount)} hotkey="C" onClick={pressCall} />}
        {options.canRaise && (
          <ActionButton compact={compact} kind="raise" hotkey="R" onClick={pressRaise}
            label={shoveOnly || (raising && amount >= options.max) ? 'All in' : raising ? noun : options.opening ? 'Bet' : 'Raise'}
            detail={shoveOnly ? formatChips(options.max) : raising ? formatChips(amount) : null} />
        )}
      </div>
    </div>
  );
}
