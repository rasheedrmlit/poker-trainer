import { useEffect, useState } from 'react';
import { art } from '../utils/art';
import RoomPicture from './RoomPicture';
import { dismissResult, buyInOf, findEvent, money, ordinal, rooms, signed, startOf } from './career';

/** Counts from one amount to another, like chips being paid out. */
function Counting({ from, to }) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setValue(to); return undefined; }
    const began = performance.now();
    let frame;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - began - 350) / 1100));
      setValue(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
      else setValue(to);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [from, to]);
  return money(value);
}

function tell(result, event, room) {
  const { payout, invested, place, cancelled, forfeited } = result;
  const net = payout - invested;
  if (cancelled) return ['The game was called off', 'The card room lost track of your table, so your buy-in has been returned.'];
  if (forfeited) return ['You gave up your seat', `${event.name} goes on without you.`];
  if (event.kind === 'cash') {
    if (net > 0) return [`You leave ${money(net)} up`, `${money(invested)} went on the table at ${room.name} and ${money(payout)} came back.`];
    if (net === 0) return ['You leave even', `You take your ${money(payout)} back from ${room.name}.`];
    if (payout === 0) return ['You leave with nothing', `${money(invested)} stays behind at ${room.name}.`];
    return [`You leave ${money(-net)} down`, `${money(invested)} went on the table at ${room.name} and ${money(payout)} came back.`];
  }
  const the = /^The /.test(event.name) ? event.name : `the ${event.name}`;
  const { name } = rival(event);
  if (event.duel) {
    return place === 1 ? [`You beat ${name}`, `Winner takes all: ${money(payout)}.`] : [`${name} beats you`, `The ${money(event.prizes[0])} goes across the table.`];
  }
  const bounties = result.bounties ? ` That includes ${money(result.bounties)} in bounties.` : '';
  if (place === 1) return [`You won ${the}`, `${event.entrants} players sat down and you have all the chips. First prize pays ${money(payout)}.${bounties}`];
  const finish = `${ordinal(place)} of ${event.entrants}`;
  const prize = event.prizes[place - 1];
  if (prize) return [`You finished ${finish}`, `In the money in ${the}, for ${money(payout)}.${bounties}`];
  if (payout) return [`Out in ${finish}`, `Short of the prizes in ${the}, but your bounties pay ${money(payout)}.`];
  const short = place - event.prizes.length;
  return [`Out in ${finish}`, short === 1 ? 'One place from the money. It stings.' : short <= 3 ? `So close: ${short} places from the money.` : `The top ${event.prizes.length} were paid in ${the}.`];
}

const rival = event => ({ name: event.name.replace('Heads-up with ', '') });

export default function Result({ career, busy, failed, onPlay }) {
  const { result } = career;
  const { room, event } = findEvent(result.event);
  const [title, text] = tell(result, event, room);
  const net = result.after + result.repaid - result.before;
  const trophy = result.place === 1 && !event.duel;
  const crown = trophy && room.id === rooms[rooms.length - 1].id;
  const opened = result.opened.map(id => rooms.find(r => r.id === id));
  const again = buyInOf(event);

  return (
    <div className="room h-full overflow-y-auto" style={{
      backgroundColor: '#0d0c0b',
      backgroundImage: `radial-gradient(ellipse 80% 90% at 50% 40%, rgba(13,12,11,0.55) 0%, rgba(10,9,8,0.95) 85%), url(${art('floor')})`,
      backgroundSize: 'cover', backgroundPosition: 'center'
    }}>
      <main className="mx-auto flex min-h-full max-w-5xl items-center justify-center gap-8 px-6 py-3 lg:gap-16">
        {trophy && (
          <img src={art(`trophy-${room.trophy}`)} alt="" draggable="false" className="hidden animate-fade-in sm:block"
            style={{ height: 'min(66vh, 520px)', filter: 'drop-shadow(0 24px 30px rgba(0,0,0,0.65))' }} />
        )}
        <div className={`w-full max-w-lg ${trophy ? '' : 'text-center'}`}>
          <h1 className="font-display text-3xl font-semibold leading-tight text-ivory lg:text-6xl">{title}</h1>
          <p className="mt-1 text-sm leading-relaxed text-gray-300 lg:mt-4 lg:text-lg">{text}</p>
          {crown && <p className="mt-1 text-sm leading-relaxed text-gold lg:mt-2 lg:text-lg">From {money(startOf(career))} in the back room to the biggest title there is. There is nothing left to prove, but the tables are still open.</p>}

          <div className="mt-3 border-y border-white/15 py-2 lg:mt-7 lg:py-5">
            <div className="text-sm text-gray-400">Bankroll</div>
            <div className="font-display text-3xl font-semibold tabular-nums text-gold lg:text-6xl">
              <Counting from={result.before} to={result.after} />
            </div>
            <div className={`mt-1 text-sm font-semibold tabular-nums lg:text-base ${net > 0 ? 'text-emerald-300' : net < 0 ? 'text-red-300' : 'text-gray-300'}`}>
              {net === 0 ? 'No change' : signed(net)}
              {result.hands > 0 && <span className="font-normal text-gray-400"> over {result.hands} {result.hands === 1 ? 'hand' : 'hands'}</span>}
            </div>
            {result.repaid > 0 && <p className="mt-1 text-sm text-gray-300">You paid Sal {money(result.repaid)}{career.debt ? ` and still owe him ${money(career.debt)}` : '. You are square'}.</p>}
          </div>

          {opened.map(next => (
            <div key={next.id} className="mt-3 flex animate-slide-up items-center gap-4 overflow-hidden rounded border border-gold/60 bg-[#221c12] text-left lg:mt-5">
              <RoomPicture room={next} className="h-14 w-28 shrink-0 lg:h-20 lg:w-40" />
              <p className="py-2 pr-4">
                <span className="block font-display text-base font-semibold leading-tight text-ivory lg:text-xl">{next.name} is open to you</span>
                <span className="block text-xs text-gray-300 lg:text-sm">Blinds {money(next.events[0].smallBlind)}/{money(next.events[0].bigBlind)}, and {next.events[1].entrants} players in {/^The /.test(next.events[1].name) ? '' : 'the '}{next.events[1].name}.</span>
              </p>
            </div>
          ))}

          {failed && <p role="alert" className="mt-3 text-sm text-red-300">Could not reach the card room. Please try again.</p>}
          <div className={`mt-3 flex flex-wrap gap-3 lg:mt-7 ${trophy ? '' : 'justify-center'}`}>
            <button onClick={dismissResult} className="btn btn-gold h-11 px-7 lg:h-12">{opened.length ? 'See the rooms' : 'Back to the rooms'}</button>
            {event.kind === 'tournament' && career.bankroll >= again && (
              <button onClick={() => onPlay(event, again)} disabled={busy} className="btn btn-slate h-11 px-6 lg:h-12 tabular-nums">Play again for {money(again)}</button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
