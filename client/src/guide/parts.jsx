import { useState } from 'react';
import Card from '../components/Card';
import RANGES from './ranges.json';
import SPOTS from './spots.json';

export const SEATS = {
  UTG: 'Under the gun', 'UTG+1': 'Under the gun +1', 'UTG+2': 'Under the gun +2', MP: 'Middle position',
  'MP+1': 'Middle position +1', HJ: 'Hijack', CO: 'Cutoff', BTN: 'Button', SB: 'Small blind', BB: 'Big blind'
};
export const openPct = seat => Math.round(RANGES.open.find(c => c.seat === seat).raisePct);

const parse = text => text.split(' ').map(c => ({ rank: c[0], suit: c[1] }));

/** Cards from a string such as "As Kd". `faded` lists positions that do not play. */
export function Cards({ cards, size = 'sm', faded = [] }) {
  return (
    <div className="flex gap-1">
      {parse(cards).map((card, i) => <Card key={i} card={card} size={size} dim={faded.includes(i)} />)}
    </div>
  );
}

/** A picture laid out on the table's own felt. */
export function Felt({ children, caption, className = '' }) {
  return (
    <figure className="my-6">
      <div className={`g-felt ${className}`}>{children}</div>
      {caption && <figcaption className="mt-2 text-sm g-muted">{caption}</figcaption>}
    </figure>
  );
}

const Labelled = ({ label, children }) => (
  <div>
    <div className="mb-1.5 text-[13px] text-ivory/75">{label}</div>
    {children}
  </div>
);

/** Hole cards and board side by side. */
export function Deal({ hole, board, holeLabel = 'You', boardLabel = 'Board', size = 'md', faded }) {
  return (
    <div className="flex flex-wrap items-end gap-x-7 gap-y-3">
      {hole && <Labelled label={holeLabel}><Cards cards={hole} size={size} /></Labelled>}
      {board && <Labelled label={boardLabel}><Cards cards={board} size={size} faded={faded} /></Labelled>}
    </div>
  );
}

export function DataTable({ head, rows, caption, numeric = [] }) {
  const align = i => (numeric.includes(i) ? 'text-right tabular-nums' : 'text-left');
  return (
    <figure className="my-6">
      <div className="g-panel overflow-x-auto">
        <table className="w-full text-[15px]">
          <thead>
            <tr>{head.map((h, i) => <th key={i} scope="col" className={`px-3.5 py-2.5 text-[13px] font-semibold g-muted ${align(i)}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="g-rule">
                {row.map((cell, i) => (
                  <td key={i} className={`px-3.5 py-2.5 align-top ${i === 0 ? 'font-semibold g-strong' : ''} ${typeof cell === 'string' && cell.length <= 16 ? 'whitespace-nowrap' : ''} ${align(i)}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <figcaption className="mt-2 text-sm g-muted">{caption}</figcaption>}
    </figure>
  );
}

/** Horizontal bars for "this hand against that one". */
export function Matchups({ rows, caption }) {
  return (
    <figure className="my-6">
      <div className="g-panel divide-y divide-[color:var(--g-line)]">
        {rows.map(({ a, b, board, pct, note }) => (
          <div key={a + b} className="px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Cards cards={a} size="xs" />
              <span className="text-sm g-muted">against</span>
              <Cards cards={b} size="xs" />
              {board && <><span className="text-sm g-muted">on</span><Cards cards={board} size="xs" /></>}
              <span className="ml-auto text-sm">{note}</span>
            </div>
            <div className="mt-2.5 flex items-center gap-3 text-sm font-semibold tabular-nums">
              <span className="w-9 g-strong">{pct}%</span>
              <div className="flex h-2 flex-1 gap-0.5" aria-hidden="true">
                <div className="rounded-sm bg-gold" style={{ width: `${pct}%` }} />
                <div className="flex-1 rounded-sm" style={{ background: 'var(--g-fold)' }} />
              </div>
              <span className="w-9 text-right g-muted">{100 - pct}%</span>
            </div>
          </div>
        ))}
      </div>
      {caption && <figcaption className="mt-2 text-sm g-muted">{caption}</figcaption>}
    </figure>
  );
}

// ------------------------------------------------------------------- seats

const AROUND = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'MP', 'MP+1', 'HJ', 'CO'];

/** The table from above, with how much each seat opens. Clockwise from the button. */
export function SeatMap() {
  return (
    <Felt caption="Share of hands worth raising from each seat when everyone before you has folded. Play moves clockwise, and the button acts last on every street after the flop.">
      <svg viewBox="0 0 700 330" className="mx-auto block w-full max-w-2xl" role="img"
        aria-label={`Opening share by seat: ${RANGES.open.map(c => `${SEATS[c.seat]} ${Math.round(c.raisePct)}%`).join(', ')}`}>
        <ellipse cx="350" cy="165" rx="205" ry="88" fill="rgba(0,0,0,0.16)" stroke="rgba(243,236,220,0.28)" strokeWidth="1.5" />
        {AROUND.map((seat, i) => {
          const angle = (90 + i * 36) * Math.PI / 180;
          const x = 350 + 278 * Math.cos(angle);
          const y = 165 + 128 * Math.sin(angle);
          return (
            <g key={seat} textAnchor="middle" fill="#f3ecdc">
              <text x={x} y={y - 2} fontSize="24" fontWeight="650" className="font-display">{seat === 'BB' ? 'Defends' : `${openPct(seat)}%`}</text>
              <text x={x} y={y + 19} fontSize="14" opacity="0.8">{seat === 'BB' || seat === 'SB' || seat === 'CO' || seat === 'HJ' || seat === 'BTN' ? SEATS[seat] : seat}</text>
            </g>
          );
        })}
        <circle cx="350" cy="232" r="13" fill="#f3ecdc" stroke="#c9a75f" strokeWidth="2" />
        <text x="350" y="237" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1a1408">D</text>
        <text x="350" y="160" textAnchor="middle" fontSize="14" fill="#f3ecdc" opacity="0.8">First to act before the flop: UTG</text>
        <text x="350" y="181" textAnchor="middle" fontSize="14" fill="#f3ecdc" opacity="0.8">First to act after it: small blind</text>
      </svg>
    </Felt>
  );
}

// ------------------------------------------------------------------ ranges

const HAND_NAMES = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten', 9: 'Nine', 8: 'Eight', 7: 'Seven', 6: 'Six', 5: 'Five', 4: 'Four', 3: 'Three', 2: 'Two' };
const nameOf = hand => hand.length === 2
  ? `Pair of ${HAND_NAMES[hand[0]].toLowerCase()}${hand[0] === '6' ? 'es' : 's'}`
  : `${HAND_NAMES[hand[0]]}-${HAND_NAMES[hand[1]].toLowerCase()} ${hand[2] === 's' ? 'suited' : 'offsuit'}`;

function mixOf(chart, i) {
  const raise = chart.raise[i];
  const call = chart.call?.[i] || 0;
  return { raise, call, fold: Math.max(0, 100 - raise - call) };
}

/** Fades towards the fold colour the less often a hand plays; a strip marks its second action. */
function shade(raise, call, fold) {
  const [main, other, share] = raise >= call ? ['raise', 'call', call] : ['call', 'raise', raise];
  const color = fold > 85 ? 'var(--g-muted)' : fold > 30 ? 'var(--g-strong)' : main === 'raise' ? 'var(--g-on-raise)' : '#fff';
  const fill = `color-mix(in srgb, var(--g-${main}) ${100 - fold}%, var(--g-fold))`;
  return { color, background: share >= 10 ? `linear-gradient(0deg, var(--g-${other}) 24%, ${fill} 24%)` : fill };
}

function RangeGrid({ chart, picked, onPick }) {
  return (
    <div className="g-grid" role="group" aria-label="Starting hands: pairs on the diagonal, suited above it, offsuit below">
      {RANGES.hands.map((hand, i) => {
        const { raise, call, fold } = mixOf(chart, i);
        return (
          <button key={hand} type="button" onClick={() => onPick(i)} onMouseEnter={() => onPick(i)} onFocus={() => onPick(i)}
            aria-label={`${nameOf(hand)}: raise ${raise}%, call ${call}%, fold ${fold}%`}
            className={picked === i ? 'is-picked' : ''}
            style={shade(raise, call, fold)}>
            {hand}
          </button>
        );
      })}
    </div>
  );
}

const Swatch = ({ color, children }) => (
  <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: color }} />{children}</span>
);

/** Pick a seat, see its chart. `kind` is "open" or "defend". */
export function RangeExplorer({ kind }) {
  const charts = RANGES[kind];
  const defending = kind === 'defend';
  const [index, setIndex] = useState(defending ? charts.length - 1 : 0);
  const [picked, setPicked] = useState(RANGES.hands.indexOf(defending ? 'Q9s' : 'KTs'));
  const chart = charts[index];
  const { raise, call, fold } = mixOf(chart, picked);
  const mix = [['Raise', raise], ['Call', call], ['Fold', fold]].filter(([, n]) => n > 0).map(([m, n]) => `${m} ${n}%`).join(', ');

  return (
    <figure className="my-6 g-panel p-3.5 sm:p-5">
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="shrink-0"><RangeGrid chart={chart} picked={picked} onPick={setPicked} /></div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={defending ? 'Your seat and theirs' : 'Your seat'}>
            {charts.map((c, i) => (
              <button key={i} type="button" aria-pressed={i === index} onClick={() => setIndex(i)} className="g-choice">
                {defending ? `${c.seat} against ${c.raiser}` : c.seat}
              </button>
            ))}
          </div>
          <div>
            <div className="font-display text-xl font-semibold g-strong">
              {defending ? `${SEATS[chart.seat]}, facing a raise from ${chart.raiser === 'UTG' ? 'under the gun' : `the ${SEATS[chart.raiser].toLowerCase()}`}` : SEATS[chart.seat]}
            </div>
            <p className="mt-1 text-[15px]">
              {defending
                ? <>Re-raise {Math.round(chart.raisePct)}% of hands, call {Math.round(chart.callPct)}%, fold the rest.</>
                : <>Raise {Math.round(chart.raisePct)}% of hands, fold the rest.</>}
            </p>
          </div>
          <div className="border-t pt-3" style={{ borderColor: 'var(--g-line)' }} aria-live="polite">
            <div className="font-semibold g-strong">{nameOf(RANGES.hands[picked])}</div>
            <div className="text-[15px] tabular-nums">{mix}</div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm g-muted">
            <Swatch color="var(--g-raise)">Raise</Swatch>
            {defending && <Swatch color="var(--g-call)">Call</Swatch>}
            <Swatch color="var(--g-fold)">Fold</Swatch>
          </div>
          <p className="text-sm g-muted">Pairs run down the diagonal. Suited hands (s) are above it, offsuit hands (o) below, and T stands for ten. {defending ? 'A strip along the bottom is the hand’s second option.' : 'Paler squares are hands to raise only some of the time.'}</p>
        </div>
      </div>
    </figure>
  );
}

// -------------------------------------------------------------------- odds

const pct = n => `${Math.round(n * 100)}%`;
const PRESETS = [['A quarter', 25], ['A third', 33], ['Half', 50], ['Three quarters', 75], ['Pot', 100], ['Twice the pot', 200]];

/** What a bet of any size asks of the caller and of the bluffer. */
export function OddsCalculator() {
  const [size, setSize] = useState(50);
  const b = size / 100;
  const pot = 40;
  const bet = Math.round(pot * b);
  const facts = [
    [pct(b / (1 + 2 * b)), 'Equity you need to call', `Pay $${bet} for a final pot of $${pot + 2 * bet}.`],
    [pct(b / (1 + b)), 'How often a bluff must work', `Risk $${bet} to win the $${pot} already there.`],
    [pct(1 / (1 + b)), 'How much of your range to continue with', 'Fold more than that and any two cards can bluff you at a profit.']
  ];
  return (
    <figure className="my-6 g-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <label htmlFor="bet-size" className="font-display text-xl font-semibold g-strong">A bet of ${bet} into ${pot}</label>
        <span className="text-[15px] tabular-nums g-muted">{size}% of the pot</span>
      </div>
      <input id="bet-size" type="range" min="10" max="200" step="1" value={size} onChange={e => setSize(+e.target.value)} className="g-range my-4 w-full" />
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map(([label, value]) => (
          <button key={value} type="button" aria-pressed={size === value} onClick={() => setSize(value)} className="g-choice">{label}</button>
        ))}
      </div>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3" aria-live="polite">
        {facts.map(([value, label, detail]) => (
          <div key={label}>
            <dd className="font-display text-3xl font-semibold tabular-nums g-strong">{value}</dd>
            <dt className="mt-1 text-[15px] font-semibold leading-snug g-strong">{label}</dt>
            <dd className="mt-1 text-sm g-muted">{detail}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

// ---------------------------------------------------------------- practice

const MOVES = { fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All-in' };

function Answers({ options, answer, picked, onPick }) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {options.map(option => {
        const state = picked == null ? '' : option === answer ? 'is-right' : option === picked ? 'is-wrong' : 'is-out';
        return (
          <button key={option} type="button" disabled={picked != null} onClick={() => onPick(option)} className={`g-answer ${state}`}>
            {MOVES[option] || option}
          </button>
        );
      })}
    </div>
  );
}

function Verdict({ right, answer, children, onReset }) {
  return (
    <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--g-line)' }}>
      <p><strong className="g-strong">{right ? 'Right.' : `Not this time. The answer is ${answer}.`}</strong> {children}</p>
      {!right && <button type="button" onClick={onReset} className="g-link mt-2 text-sm">Try again</button>}
    </div>
  );
}

/** A hand to play. Every answer is checked against the coach by the tests. */
export function Spot({ id }) {
  const spot = SPOTS[id];
  const [picked, setPicked] = useState(null);
  const bet = spot.bet || 0;
  const facts = [spot.board && ['Pot', spot.pot - bet], bet && [spot.board ? 'They bet' : 'They raise to', bet], ['Stacks', spot.stack || 200]].filter(Boolean);
  return (
    <section className="my-5 g-panel overflow-hidden" aria-label="Practice hand">
      <div className="g-felt flex flex-wrap items-end justify-between gap-x-8 gap-y-3" style={{ borderRadius: 0 }}>
        <Deal hole={spot.hole} board={spot.board} holeLabel={SEATS[spot.hero]} />
        <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[15px] tabular-nums">
          {facts.map(([label, value]) => <div key={label} className="contents"><dt className="text-ivory/75">{label}</dt><dd className="text-right font-semibold">${value}</dd></div>)}
        </dl>
      </div>
      <div className="p-4 sm:p-5">
        <p className="font-semibold g-strong">{spot.ask}</p>
        <Answers options={spot.options} answer={spot.answer} picked={picked} onPick={setPicked} />
        <div aria-live="polite">
          {picked && <Verdict right={picked === spot.answer} answer={MOVES[spot.answer].toLowerCase()} onReset={() => setPicked(null)}>{spot.why}</Verdict>}
        </div>
      </div>
    </section>
  );
}

/** A question with one right answer. `deal` puts cards above it. */
export function Question({ deal, ask, options, answer, children }) {
  const [picked, setPicked] = useState(null);
  return (
    <section className="my-5 g-panel overflow-hidden" aria-label="Practice question">
      {deal && <div className="g-felt flex flex-wrap items-end gap-x-7 gap-y-3" style={{ borderRadius: 0 }}>{deal}</div>}
      <div className="p-4 sm:p-5">
        <p className="font-semibold g-strong">{ask}</p>
        <Answers options={options} answer={answer} picked={picked} onPick={setPicked} />
        <div aria-live="polite">
          {picked && <Verdict right={picked === answer} answer={answer[0].toLowerCase() === answer[0] || /^[A-Z] |^[A-Z]-/.test(answer) ? answer : answer[0].toLowerCase() + answer.slice(1)} onReset={() => setPicked(null)}>{children}</Verdict>}
        </div>
      </div>
    </section>
  );
}

export const Practice = () => <h2>Your turn</h2>;
