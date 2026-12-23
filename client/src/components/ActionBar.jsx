import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import { chipSign, formatChips } from '../utils/cards';
import { useIsMobile } from '../hooks/useIsMobile';

const BUTTONS = { fold: 'btn-slate', check: 'btn-green', call: 'btn-green', raise: 'btn-gold' };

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
      className={`btn min-w-0 flex-1 ${BUTTONS[kind]}`}
      style={{ height: compact ? 38 : 56, fontSize: compact ? 14 : 18 }}
    >
      <span>{label}</span>
      {detail && <span className="font-bold tabular-nums">{detail}</span>}
      {!compact && <kbd className="ml-1 hidden rounded border border-current px-1.5 font-poker text-[10px] font-medium leading-4 opacity-50 lg:inline">{hotkey}</kbd>}
    </button>
  );
}

export default function ActionBar({
  gameState, isMyTurn, myPlayer, onAction, onGetSuggestion, showCoaching, onToggleCoaching, onSkip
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
    background: 'linear-gradient(180deg, #1f1c19 0%, #110f0e 100%)',
    boxShadow: '0 -1px 0 rgba(201,167,95,0.28), 0 -12px 30px rgba(0,0,0,0.45)'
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
          {onSkip && myPlayer?.dealtIn && myPlayer.folded && gameState.currentPlayerId && (
            <button onClick={onSkip} className="btn btn-gold ml-auto mr-3 px-4 text-sm" style={{ height: compact ? 32 : 42 }}>Skip to next hand</button>
          )}
          <button
            onClick={onToggleCoaching}
            aria-pressed={showCoaching}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${showCoaching ? 'border-gold/50 text-gold' : 'border-white/15 text-gray-400'}`}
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
                    value === amount ? 'btn-gold' : 'border border-white/10 bg-white/5 text-ivory hover:bg-white/10'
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
            style={{ background: `linear-gradient(90deg, #c9a75f ${filled}%, #37332e ${filled}%)` }}
          />
          <label className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">{chipSign()}</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Exact amount"
              value={draft ?? amount}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={() => draft !== null && commitDraft()}
              onKeyDown={(e) => { if (e.key === 'Enter') pressRaise(); if (e.key === 'Escape') setRaising(false); }}
              className={`field w-24 pl-6 pr-2 text-right font-bold tabular-nums ${compact ? 'h-8 text-sm' : 'h-9'}`}
            />
          </label>
        </div>
      )}

      <div className="mx-auto flex max-w-4xl px-3" style={{ gap: compact ? 6 : 10, paddingTop: compact ? 5 : 10, paddingBottom: compact ? 3 : 6 }}>
        <button
          onClick={onGetSuggestion}
          title="Get coaching hint (H)"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-gold/50 font-semibold text-gold transition-colors hover:bg-gold/10"
          style={{ height: compact ? 38 : 56, padding: compact ? '0 12px' : '0 20px', fontSize: compact ? 13 : 15 }}
        >
          <Icon name="bulb" size={compact ? 15 : 18} /> Hint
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
