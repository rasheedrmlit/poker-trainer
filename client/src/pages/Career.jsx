import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BankrollCurve from '../campaign/BankrollCurve';
import Result from '../campaign/Result';
import RoomPicture from '../campaign/RoomPicture';
import Icon from '../components/Icon';
import {
  LOAN, REPAY_AT, START, beginCareer, borrow, buyInOf, enter, exportCareer, findEvent, forfeit, importCareer,
  isBroke, isOpen, money, ordinal, rooms, signed, tournamentOf, useCareer, wayIn
} from '../campaign/career';
import { art } from '../utils/art';

const PANEL = 'border border-white/10 bg-[#171412]';
const quiet = 'text-sm font-medium text-gray-400 underline decoration-white/20 underline-offset-4 hover:text-ivory';

/** A button that asks once more before doing something you cannot take back. */
function Confirm({ children, question, yes, onYes }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button onClick={() => setAsking(true)} className={quiet}>{children}</button>;
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm text-ivory">
      {question}
      <button onClick={() => { setAsking(false); onYes(); }} className="btn btn-slate px-3 py-1.5">{yes}</button>
      <button onClick={() => setAsking(false)} className="btn btn-slate px-3 py-1.5">Cancel</button>
    </span>
  );
}

function LoadCareer() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [bad, setBad] = useState(false);
  if (!open) return <button onClick={() => setOpen(true)} className={quiet}>Load a campaign from another device</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); setBad(!importCareer(code)); }}>
      <div className="flex gap-2">
        <input autoFocus aria-label="Campaign code" value={code} onChange={e => setCode(e.target.value)} placeholder="Paste your campaign code"
          className="field min-w-0 flex-1 px-3 py-2 text-sm" />
        <button className="btn btn-slate px-4 text-sm">Load</button>
      </div>
      {bad && <p role="alert" className="mt-1.5 text-sm text-red-300">That code is not complete. Copy it again from your other device.</p>}
    </form>
  );
}

function Welcome() {
  const navigate = useNavigate();
  const last = rooms[rooms.length - 1];
  return (
    <div className="room h-full overflow-y-auto bg-ink" style={{
      backgroundImage: `linear-gradient(90deg, #0d0c0b 0%, rgba(13,12,11,0.95) 36%, rgba(13,12,11,0.8) 52%, rgba(13,12,11,0) 78%), url(${art('hero')})`,
      backgroundSize: 'cover', backgroundPosition: 'right center'
    }}>
      <main className="flex min-h-full max-w-[30rem] flex-col justify-center px-6 py-4 lg:max-w-xl lg:px-16 lg:py-6">
        <button onClick={() => navigate('/')} className="-ml-1 mb-2 flex items-center gap-1 self-start text-sm text-gray-300 hover:text-ivory lg:mb-10"><Icon name="back" size={18} />Home</button>
        <h1 className="font-display text-[28px] font-semibold leading-tight text-ivory lg:text-6xl">{money(START)} and a seat in the back room</h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-300 lg:mt-5 lg:text-lg">
          Turn it into a bankroll. Play cash games you can leave whenever you like, tournaments you have to survive, and heads-up
          matches where one of you takes everything. Build up enough, or win a room’s tournament, and a better room opens.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-gray-300 lg:mt-3 lg:text-lg">
          There are six. The last one holds {last.events[1].name.replace('The', 'the')}: {last.events[1].entrants} players, {money(last.events[1].prizes[0])} to the winner.
        </p>
        <button onClick={beginCareer} className="btn btn-gold mt-3 h-12 shrink-0 text-lg lg:mt-8 lg:h-14">Start with {money(START)}</button>
        <div className="mt-3 lg:mt-4"><LoadCareer /></div>
        <p className="mt-2 text-sm text-gray-400 lg:mt-4">It is all play money.</p>
      </main>
    </div>
  );
}

function Trophy({ room, won, size }) {
  return (
    <img src={art(`trophy-${room.trophy}`)} alt="" draggable="false" style={{
      height: size, filter: won ? 'drop-shadow(0 3px 5px rgba(0,0,0,0.6))' : 'grayscale(1) brightness(0.42) contrast(0.8)'
    }} />
  );
}

/** The six rooms in order, as a way up. */
function RoomList({ career, selected, onSelect }) {
  return (
    <nav aria-label="Rooms" className="flex gap-1.5 overflow-x-auto pb-1 lg:gap-2">
      {rooms.map((room) => {
        const open = isOpen(career, room);
        const won = career.trophies[tournamentOf(room).id];
        return (
          <button key={room.id} onClick={() => onSelect(room.id)} aria-pressed={selected === room.id}
            className={`relative min-w-[112px] flex-1 overflow-hidden rounded border text-left ${selected === room.id ? 'border-gold' : 'border-white/10 hover:border-white/30'}`}>
            <RoomPicture room={room} className={`h-10 lg:h-16 ${open ? '' : 'opacity-35 grayscale'}`} />
            {won && <span title="Tournament won" className="absolute right-1.5 top-1 lg:right-2 lg:top-2"><Trophy room={room} won size={32} /></span>}
            {!open && <Icon name="lock" size={16} className="absolute right-2 top-2 text-gray-300" />}
            <div className="bg-[#171412] px-2 py-1.5 lg:px-3 lg:py-2">
                <div className={`truncate text-[11px] font-semibold lg:text-sm ${open ? 'text-ivory' : 'text-gray-400'}`}>{room.name}</div>
                <div className="truncate text-[11px] tabular-nums text-gray-400 lg:text-xs">{open ? `Blinds ${money(room.events[0].smallBlind)}/${money(room.events[0].bigBlind)}` : `Opens at ${money(room.opens)}`}</div>
            </div>
          </button>
        );
      })}
    </nav>
  );
}

function Risk({ amount, bankroll }) {
  if (amount > bankroll) return null;
  const part = amount / bankroll;
  if (part < 0.25) return null;
  return (
    <span className={part >= 0.5 ? 'text-red-300' : 'text-[#e0b25a]'}>
      {part > 0.97 ? 'That is everything you have.' : `That is ${Math.round(part * 100)}% of your bankroll.`}
    </span>
  );
}

function Game({ event, career, locked, busy, onEnter }) {
  const cash = event.kind === 'cash';
  const most = cash ? Math.max(event.min, Math.min(event.max, Math.floor(career.bankroll))) : event.buyIn;
  const [chosen, setChosen] = useState(null);
  // A hundred big blinds is the usual buy-in; start there if it can be afforded.
  const buyIn = cash ? Math.min(most, chosen ?? Math.min(event.bigBlind * 100, most)) : event.buyIn;
  const [showPrizes, setShowPrizes] = useState(false);
  const short = career.bankroll < buyInOf(event);
  const wins = career.trophies[event.id];
  const detail = cash
    ? `No-limit hold’em, ${event.seats} seats. Leave with your chips whenever you like.`
    : event.duel ? `One opponent, one winner. Blinds go up every ${event.pace} hands.`
      : `${event.entrants} players, top ${event.prizes.length} paid. Blinds go up every ${event.pace} hands${event.pace < 5 ? ', so expect it to be quick' : ''}.`;

  return (
    <article className="border-t border-white/10 py-3 first:border-t-0 first:pt-0 last:pb-0 lg:py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-[220px] flex-1">
          <h3 className="font-display text-lg font-semibold leading-tight text-ivory lg:text-xl">
            {event.name}{cash && <span className="ml-2 tabular-nums">{money(event.smallBlind)}/{money(event.bigBlind)}</span>}
          </h3>
          <p className="mt-0.5 text-sm leading-snug text-gray-300">
            {detail}{event.bounty ? ` ${money(event.bounty)} for each player you knock out.` : ''}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm tabular-nums text-gray-400">
            {!cash && <span className="font-semibold text-gold">{money(event.prizes[0])} to the winner</span>}
            {event.prizes?.length > 1 && (
              <button onClick={() => setShowPrizes(!showPrizes)} aria-expanded={showPrizes} className="underline decoration-white/20 underline-offset-4 hover:text-ivory">All prizes</button>
            )}
            {wins && <span>Won {wins === 1 ? 'once' : `${wins} times`}</span>}
            {!locked && !short && <Risk amount={buyIn} bankroll={career.bankroll} />}
          </p>
        </div>
        {cash && !locked && !short && most > event.min && (
          <label className="flex w-40 flex-col gap-1.5 text-xs text-gray-400 lg:w-48">
            <span className="flex justify-between tabular-nums"><span>Buy-in</span><span>{Math.round(buyIn / event.bigBlind)} big blinds</span></span>
            <input type="range" min={event.min} max={most} step={event.bigBlind} value={buyIn} onChange={e => setChosen(Number(e.target.value))}
              className="h-2 w-full appearance-none rounded-full"
              style={{ background: `linear-gradient(90deg, #c9a75f ${(buyIn - event.min) / (most - event.min) * 100}%, #37332e 0)` }} />
          </label>
        )}
        <button onClick={() => onEnter(event, buyIn)} disabled={locked || short || busy}
          className={`btn h-11 w-44 shrink-0 text-[15px] tabular-nums lg:h-12 lg:w-48 ${locked || short ? 'btn-slate' : 'btn-gold'}`}>
          {short && !locked ? `Needs ${money(buyInOf(event))}` : `${cash ? 'Sit down with' : event.duel ? 'Play for' : 'Enter for'} ${money(buyIn)}`}
        </button>
      </div>
      {showPrizes && (
        <ol className="mt-2 flex animate-fade-in flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums text-gray-300">
          {event.prizes.map((prize, i) => <li key={i}><span className="text-gray-400">{ordinal(i + 1)}</span> {money(prize)}</li>)}
        </ol>
      )}
    </article>
  );
}

function InPlay({ career, onResume }) {
  const { room, event } = findEvent(career.active.event);
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded border border-gold/60 bg-[#221c12] px-4 py-3">
      <div className="min-w-[200px] flex-1">
        <h2 className="font-display text-lg font-semibold text-ivory lg:text-xl">Your seat is waiting</h2>
        <p className="text-sm text-gray-300">
          {event.kind === 'cash' ? `Cash game at ${room.name}` : event.name}, bought in for {money(career.active.invested)}. The game is paused until you are back.
        </p>
      </div>
      {event.kind === 'tournament' && <Confirm question="Your buy-in is lost." yes="Give up the seat" onYes={forfeit}>Give up</Confirm>}
      <button onClick={onResume} className="btn btn-gold h-11 px-7">Back to the table</button>
    </section>
  );
}

function Broke({ career }) {
  return (
    <section className="rounded border border-gold/60 bg-[#221c12] px-4 py-3 lg:px-5 lg:py-4">
      <h2 className="font-display text-xl font-semibold text-ivory">You are down to {money(career.bankroll)}</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-300">
        That will not buy a seat anywhere. Sal slides {money(LOAN)} across the bar. Pay him back when your bankroll reaches {money(REPAY_AT)}.
        {career.debt > 0 && ` You already owe him ${money(career.debt)}.`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button onClick={borrow} className="btn btn-gold h-11 px-6">Take the {money(LOAN)}</button>
        <Confirm question="This erases your campaign." yes="Start over" onYes={beginCareer}>Start a new campaign instead</Confirm>
      </div>
    </section>
  );
}

function Record({ career }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportCareer());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { window.prompt('Copy your campaign code:', exportCareer()); }
  };
  const cash = career.log.filter(g => findEvent(g.event)?.event.kind === 'cash');
  const events = career.log.filter(g => findEvent(g.event)?.event.kind === 'tournament');
  const net = list => list.reduce((sum, g) => sum + g.payout - g.invested, 0);
  const rows = [
    ['Highest bankroll', money(career.peak)],
    ['Cash games', cash.length ? `${signed(net(cash))} over ${cash.length}` : 'None yet'],
    ['Tournaments', events.length ? `${signed(net(events))} over ${events.length}` : 'None yet'],
    ['Paid finishes', events.length ? `${events.filter(g => g.payout > 0).length} of ${events.length}` : 'None yet'],
    ['Hands played', career.hands.toLocaleString('en-US')]
  ];
  if (career.debt > 0) rows.push(['You owe Sal', money(career.debt)]);

  return (
    <aside className="space-y-5 lg:w-[340px] lg:shrink-0">
      <section className={`rounded p-4 ${PANEL}`}>
        <h2 className="mb-2 text-sm font-semibold text-gray-300">Your bankroll, game by game</h2>
        <BankrollCurve career={career} />
      </section>
      <section className={`rounded p-4 ${PANEL}`}>
        <h2 className="mb-3 text-sm font-semibold text-gray-300">Tournament trophies</h2>
        <ul className="grid grid-cols-6 items-end">
          {rooms.map((room) => {
            const event = tournamentOf(room);
            const wins = career.trophies[event.id] || 0;
            return (
              <li key={room.id} title={`${event.name}: ${wins ? `won ${wins === 1 ? 'once' : `${wins} times`}` : 'not won yet'}`} className="flex flex-col items-center">
                <Trophy room={room} won={wins > 0} size={room.trophy === 'crown' ? 62 : 52} />
                <span className="sr-only">{event.name}, {wins ? `won ${wins}` : 'not won yet'}</span>
                <span className="mt-1 h-4 text-xs font-semibold tabular-nums text-gold">{wins > 1 ? `×${wins}` : ''}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className={`rounded p-4 ${PANEL}`}>
        <dl className="space-y-1.5 text-sm tabular-nums">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3"><dt className="text-gray-400">{label}</dt><dd className="font-semibold text-ivory">{value}</dd></div>
          ))}
        </dl>
        <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
          <p className="text-sm leading-relaxed text-gray-400">Your campaign is saved in this browser. To carry on somewhere else, copy its code and load it there.</p>
          <button onClick={copy} className="btn btn-slate w-full py-2 text-sm">{copied ? 'Copied' : 'Copy campaign code'}</button>
          {!career.active && <>
            <div><LoadCareer /></div>
            <div><Confirm question="This erases everything above." yes="Start over" onYes={beginCareer}>Start a new campaign</Confirm></div>
          </>}
        </div>
      </section>
    </aside>
  );
}

export default function Career({ playerName }) {
  const career = useCareer();
  const navigate = useNavigate();
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!career) return <Welcome />;

  const play = async (event, buyIn) => {
    setBusy(true);
    setFailed(false);
    try {
      navigate(`/table/${await enter(event, buyIn, playerName || 'Player')}`);
    } catch (err) {
      console.error(err);
      setFailed(true);
      setBusy(false);
    }
  };

  if (career.result) return <Result career={career} busy={busy} failed={failed} onPlay={play} />;

  const openRooms = rooms.filter(room => isOpen(career, room));
  // Start at the best room where the cash game is within reach.
  const fitting = openRooms.filter(room => room.events[0].min <= career.bankroll).pop() || openRooms[0];
  const room = rooms.find(r => r.id === picked) || (career.active && findEvent(career.active.event).room) || fitting;
  const open = isOpen(career, room);
  const way = wayIn(room);

  return (
    <div className="room h-full overflow-y-auto bg-ink">
      <header className="sticky top-0 z-30 flex items-center gap-3 px-3 py-2 lg:px-8 lg:py-3" style={{
        background: 'linear-gradient(180deg, #1f1c19 0%, #151311 100%)', boxShadow: '0 1px 0 rgba(201,167,95,0.28)'
      }}>
        <button aria-label="Home" onClick={() => navigate('/')} className="rounded p-1.5 text-gray-300 hover:bg-white/10 hover:text-ivory"><Icon name="back" /></button>
        <h1 className="mr-auto font-display text-xl font-semibold text-ivory lg:text-2xl">Campaign</h1>
        <span className="text-sm text-gray-400">Bankroll</span>
        <span className="font-display text-2xl font-semibold tabular-nums text-gold lg:text-3xl">{money(career.bankroll)}</span>
      </header>

      <div className="mx-auto max-w-[1280px] space-y-4 px-3 py-3 lg:space-y-6 lg:px-8 lg:py-6">
        {career.active && <InPlay career={career} onResume={() => navigate(`/table/${career.active.tableId}`)} />}
        {isBroke(career) && <Broke career={career} />}
        <RoomList career={career} selected={room.id} onSelect={setPicked} />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
          <main className={`min-w-0 flex-1 overflow-hidden rounded ${PANEL}`}>
            <RoomPicture room={room} className="h-24 lg:h-56">
              <div className="absolute inset-0" style={{ background: 'linear-gradient(0deg, #171412 0%, rgba(23,20,18,0.55) 42%, rgba(23,20,18,0) 80%)' }} />
              <div className="absolute inset-x-0 bottom-0 px-4 pb-1 lg:px-6 lg:pb-2">
                <h2 className="font-display text-3xl font-semibold text-ivory lg:text-5xl">{room.name}</h2>
              </div>
            </RoomPicture>
            <div className="px-4 pb-4 pt-1 lg:px-6 lg:pb-6">
              <p className="mb-4 text-gray-300 lg:text-lg">{room.blurb}</p>
              {!open && (
                <p className="mb-4 flex items-start gap-2 rounded border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-ivory">
                  <Icon name="lock" size={17} className="mt-0.5 shrink-0 text-gold" />
                  <span>Build your bankroll to {money(way.bankroll)}, or win {/^The /.test(way.event.name) ? '' : 'the '}{way.event.name}, and the door opens for good.</span>
                </p>
              )}
              {failed && <p role="alert" className="mb-3 text-sm text-red-300">Could not reach the card room. Your bankroll is untouched. Please try again.</p>}
              {room.events.map(event => (
                <Game key={event.id} event={event} career={career} locked={!open || !!career.active} busy={busy} onEnter={play} />
              ))}
            </div>
          </main>
          <Record career={career} />
        </div>
      </div>
    </div>
  );
}
