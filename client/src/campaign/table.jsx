// What a campaign game adds to the ordinary table.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { findEvent, follow, levels, money, ordinal, recover, useCareer } from './career';

const CASH_OUT_PAUSE = 2500; // long enough to see how the last hand ended
const IN_HAND = new Set(['preflop', 'flop', 'turn', 'river']);
const plain = n => n.toLocaleString('en-US');

/** Everything the table page needs for a campaign game; `view` is null at any other table. */
export function useCampaignTable({ tableId, gameState, playerId, name, missingTable, sendCampaign }) {
  const navigate = useNavigate();
  const career = useCareer();
  const [showStandings, setShowStandings] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const recovering = useRef(null);

  const view = (gameState?.tableId === tableId && gameState.campaign) || null;
  const { room, event } = (view && findEvent(view.eventId)) || {};
  const active = career?.active?.tableId === tableId ? career.active : null;
  const tournament = view?.kind === 'tournament';
  const hero = gameState?.players?.find(p => p.id === playerId);

  useEffect(() => { if (view) follow(tableId, view); }, [view, tableId]);

  useEffect(() => {
    if (missingTable?.tableId !== tableId || recovering.current === tableId) return;
    recovering.current = tableId;
    const go = id => navigate(id ? `/table/${id}` : '/campaign', { replace: true });
    if (!active) go(null);
    else recover(name).then(go, () => go(null));
  }, [missingTable, tableId]);

  const cashedOut = view?.kind === 'cash' && view.status === 'finished';
  useEffect(() => { if (cashedOut) navigate('/campaign'); }, [cashedOut, navigate]);

  // Asked to leave in the middle of a hand: go once it is over.
  const canGo = leaving && view?.canCashOut && view.status === 'playing';
  useEffect(() => {
    if (!canGo) return undefined;
    const timer = setTimeout(() => sendCampaign('cash-out'), gameState.state === 'hand_complete' ? CASH_OUT_PAUSE : 0);
    return () => clearTimeout(timer);
  }, [canGo, sendCampaign]);

  const base = { view, room, event, tournament, bankroll: career?.bankroll ?? 0, sendCampaign, showStandings };
  const seat = active ? { playerId: active.playerId, token: active.token } : undefined;
  if (!view || !hero) return { ...base, seat };

  const inHand = IN_HAND.has(gameState.state);
  const control = 'rounded px-2.5 py-1 text-xs font-semibold lg:px-3.5 lg:py-1.5 lg:text-sm';
  let status, controls;
  if (tournament) {
    status = event.duel
      ? <span>{raiseText(view)}</span>
      : <>
          <span className="hidden sm:inline">{raiseText(view)}</span>
          <span className="text-ivory">{view.remaining} of {event.entrants} left</span>
          {view.rank > 0 && <span className="text-gold">You are {ordinal(view.rank)}</span>}
        </>;
    controls = (
      <button onClick={() => setShowStandings(true)} className={`btn btn-slate ${control}`}>
        <Icon name="trophy" size={15} />{event.duel ? 'Match' : 'Standings'}
      </button>
    );
  } else {
    const net = hero.stack + (inHand ? hero.totalBetThisHand : 0) - view.invested;
    const topUp = Math.floor(Math.min(event.max - hero.stack, base.bankroll));
    status = <span className={net > 0 ? 'text-emerald-300' : net < 0 ? 'text-red-300' : 'text-ivory'}>{net === 0 ? 'Even' : `${net > 0 ? 'Up' : 'Down'} ${money(Math.abs(net))}`}</span>;
    controls = view.status !== 'playing' ? null : <>
      {!inHand && topUp >= event.bigBlind * 20 && hero.stack + topUp >= event.min && (
        <button onClick={() => sendCampaign('add-chips', { amount: topUp })} className={`btn btn-slate ${control}`}>Add {money(topUp)}</button>
      )}
      <button onClick={() => (view.canCashOut ? sendCampaign('cash-out') : setLeaving(!leaving))} aria-pressed={leaving}
        className={`btn ${leaving ? 'btn-slate' : 'btn-gold'} ${control}`}>
        {leaving ? 'Leaving after this hand' : 'Cash out'}
      </button>
    </>;
  }
  return { ...base, seat, bar: { title: tournament ? event.name : room.name, status, controls }, close: () => setShowStandings(false) };
}

function raiseText({ next, handsLeft }) {
  if (!next) return 'Final level';
  return handsLeft === 0 ? 'Up next hand' : `Up in ${handsLeft + 1} hands`;
}

/** News from the tournament floor, shown over the table for a few seconds. */
export function Notices({ list }) {
  const [shown, setShown] = useState([]);
  const key = list.map(n => n.id).join();
  useEffect(() => {
    setShown(list);
    if (!list.length) return undefined;
    const timer = setTimeout(() => setShown([]), 4500);
    return () => clearTimeout(timer);
  }, [key]);

  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-2 z-30 flex flex-col items-center gap-1.5 px-3 lg:top-3">
      {shown.map(notice => (
        <div key={notice.id} className={`animate-slide-up rounded-[3px] px-4 py-1.5 text-center text-xs font-semibold shadow-xl lg:px-6 lg:py-2 lg:text-base ${
          notice.tone === 'good' ? 'bg-gold text-ink' : notice.tone === 'tense' ? 'bg-[#7a1622] text-ivory' : 'bg-ivory text-ink'}`}>
          {notice.text}
        </div>
      ))}
    </div>
  );
}

/** Shown in place of the deal button once you have no chips or the event is over. */
export function CampaignFooter({ campaign: { view, event, bankroll, tournament, sendCampaign } }) {
  const navigate = useNavigate();
  if (tournament) {
    const won = view.place === 1;
    return (
      <div className="text-center">
        <p className="font-display text-xl font-semibold text-ivory lg:text-2xl">
          {won ? (event.duel ? 'You won the match' : 'You won the tournament') : event.duel ? 'You lost the match' : `Out in ${ordinal(view.place)} place`}
        </p>
        <p className="mb-3 mt-1 text-sm text-gray-300">{view.payout ? `You collect ${money(view.payout)}.` : 'Nothing to collect this time.'}</p>
        <button onClick={() => navigate('/campaign')} className="btn btn-gold w-full py-3 text-base">Continue</button>
      </div>
    );
  }
  const amounts = [...new Set([Math.min(event.max, Math.floor(bankroll)), event.min])].filter(n => n >= event.min && n <= bankroll);
  return (
    <div className="space-y-2 text-center">
      <p className="font-display text-lg font-semibold leading-none text-ivory lg:text-2xl">You are out of chips</p>
      <p className="text-xs text-gray-300 lg:pb-1 lg:text-sm">
        {amounts.length ? `${money(bankroll)} left in your bankroll.` : `${money(bankroll)} left, not enough to buy back in.`}
      </p>
      <div className="flex gap-2">
        {amounts.map(amount => (
          <button key={amount} onClick={() => sendCampaign('add-chips', { amount })} className="btn btn-slate flex-1 py-2 text-sm lg:py-2.5">Rebuy {money(amount)}</button>
        ))}
      </div>
      <button onClick={() => sendCampaign('cash-out')} className="btn btn-gold w-full py-2 text-sm lg:py-2.5">Leave the table</button>
    </div>
  );
}

export function Standings({ campaign: { view, event, close } }) {
  const paid = event.prizes.length;
  const heading = 'mb-2 mt-6 font-display text-lg font-semibold text-gold first:mt-0';
  return (
    <div className="room fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60" onClick={close} />
      <aside aria-label="Standings" className="relative ml-auto h-full w-full max-w-sm animate-slide-up overflow-y-auto border-l border-gold/25 bg-gray-900">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-gray-900 px-5 py-3">
          <h2 className="font-display text-2xl font-semibold text-ivory">{event.name}</h2>
          <button aria-label="Close" onClick={close} className="p-1 text-gray-400 hover:text-ivory"><Icon name="close" /></button>
        </header>
        <div className="p-5 text-sm tabular-nums text-gray-300">
          {!event.duel && (
            <dl className="mb-6 grid grid-cols-3 gap-3">
              {[['Players left', `${view.remaining} of ${event.entrants}`], ['Your place', view.rank ? ordinal(view.rank) : 'Out'], ['Average stack', plain(view.average)]].map(([label, value]) => (
                <div key={label}><dt className="text-xs text-gray-400">{label}</dt><dd className="mt-0.5 text-lg font-semibold text-ivory">{value}</dd></div>
              ))}
            </dl>
          )}

          <h3 className={heading}>Chip leaders</h3>
          <ol>
            {view.leaders.map((p, i) => (
              <li key={p.name + i} className={`flex justify-between border-b border-white/5 py-1.5 ${p.you ? 'font-semibold text-gold' : ''}`}>
                <span>{i + 1}. {p.you ? 'You' : p.name}{p.here && !p.you && !event.duel ? <span className="ml-2 text-xs text-gray-500">at your table</span> : null}</span>
                <span>{plain(p.stack)}</span>
              </li>
            ))}
          </ol>

          <h3 className={heading}>Prizes</h3>
          <ol>
            {event.prizes.map((prize, i) => {
              const sure = view.remaining <= paid && i === view.remaining - 1; // what you have locked up
              return (
                <li key={i} className={`flex justify-between border-b border-white/5 py-1.5 ${sure ? 'font-semibold text-gold' : ''}`}>
                  <span>{ordinal(i + 1)}{sure && view.status === 'playing' ? ' (yours at least)' : ''}</span><span>{money(prize)}</span>
                </li>
              );
            })}
          </ol>
          {event.bounty && <p className="mt-2 text-gray-400">Plus {money(event.bounty)} for every player you knock out. You have {view.knockouts}, worth {money(view.bounties)}.</p>}

          <h3 className={heading}>Blinds</h3>
          <ol>
            {levels.slice(view.level - 1, view.level + 4).map(([small, big], i) => (
              <li key={big} className={`flex justify-between border-b border-white/5 py-1.5 ${i ? '' : 'font-semibold text-gold'}`}>
                <span>Level {view.level + i}{i === 0 ? ', now' : i === 1 ? `, ${raiseText(view).toLowerCase().replace('up ', '')}` : ''}</span><span>{plain(small)}/{plain(big)}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
