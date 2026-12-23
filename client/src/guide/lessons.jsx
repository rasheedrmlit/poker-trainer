import { Link } from 'react-router-dom';
import { Cards, Deal, DataTable, Felt, Matchups, OddsCalculator, Practice, Question, RangeExplorer, SeatMap, Spot } from './parts';

const RANKING = [
  ['Royal flush', 'As Ks Qs Js Ts', [], '1 in 30,940', 'Ace to ten in one suit. Nothing beats it.'],
  ['Straight flush', '9h 8h 7h 6h 5h', [], '1 in 3,590', 'Five in a row in one suit.'],
  ['Four of a kind', 'Qs Qh Qd Qc 7s', [4], '1 in 595', 'All four of a rank.'],
  ['Full house', 'Ks Kh Kd 8c 8s', [], '2.6%', 'Three of one rank and two of another. The three decide ties.'],
  ['Flush', 'Ad Jd 8d 6d 2d', [], '3.0%', 'Any five of one suit. The highest card decides ties.'],
  ['Straight', 'Tc 9d 8s 7h 6c', [], '4.6%', 'Five in a row. An ace can be high or low (A-2-3-4-5) but not wrap around.'],
  ['Three of a kind', '7s 7h 7d Kc 4s', [3, 4], '4.8%', 'A set if two of them are in your hand, trips if one is.'],
  ['Two pair', 'As Ad 9c 9h Kd', [4], '23.5%', 'The higher pair is compared first.'],
  ['One pair', 'Jh Jc As 8d 3c', [2, 3, 4], '43.8%', 'The most common result with seven cards.'],
  ['High card', 'Ah Qd 9s 6c 3h', [1, 2, 3, 4], '17.4%', 'Nothing at all. Your best card plays.']
];

const Rankings = () => (
  <Felt caption="Dimmed cards are kickers: they only break ties. The figure is how often that is your best hand if you see all seven cards.">
    <div className="divide-y divide-ivory/15">
      {RANKING.map(([name, cards, faded, odds, note]) => (
        <div key={name} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 first:pt-0 last:pb-0">
          <Cards cards={cards} faded={faded} />
          <div className="min-w-[13rem] flex-1">
            <div className="font-display text-lg font-semibold leading-tight">{name}</div>
            <div className="text-sm text-ivory/80">{note}</div>
          </div>
          <div className="text-right text-[15px] font-semibold tabular-nums">{odds}</div>
        </div>
      ))}
    </div>
  </Felt>
);

const Street = ({ name, board, pot, children }) => (
  <div className="grid gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[232px_1fr]">
    <div>
      <div className="mb-2 flex items-baseline justify-between"><span className="font-display text-lg font-semibold">{name}</span><span className="text-sm tabular-nums text-ivory/80">Pot {pot}</span></div>
      <Cards cards={board} />
    </div>
    <p className="text-[15px] leading-relaxed text-ivory/90">{children}</p>
  </div>
);

const Texture = ({ name, board, children }) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3.5 first:pt-0 last:pb-0">
    <Cards cards={board} />
    <div className="min-w-[15rem] flex-1">
      <div className="font-display text-lg font-semibold leading-tight">{name}</div>
      <p className="mt-0.5 text-[15px] leading-relaxed text-ivory/85">{children}</p>
    </div>
  </div>
);

export const CHAPTERS = [
  {
    title: 'The basics',
    blurb: 'How a hand runs, what beats what, and why your seat matters as much as your cards.',
    lessons: [
      {
        id: 'how-a-hand-works',
        title: 'How a hand works',
        body: () => <>
          <p>You get two cards nobody else can see. Five more are dealt face up in the middle for everyone. Your hand is the best five of those seven, and there are four rounds of betting along the way. You win by having the best hand at the end, or by being the only one left.</p>
          <p>Two players put money in before the cards are dealt: the small blind and the big blind. In a $1/$2 game that is $1 and $2. They give everyone else something to play for. The dealer button moves one seat clockwise each hand, so everybody takes a turn.</p>
          <h2>One hand, start to finish</h2>
          <p>You are on the button in a $1/$2 game, everyone has $200, and it is folded to you.</p>
          <Felt>
            <div className="divide-y divide-ivory/15">
              <Street name="Preflop" board="Ah Th" pot="$11">You raise to $5. The small blind folds, leaving $1 behind, and the big blind calls $3 more.</Street>
              <Street name="Flop" board="Ts 6h 2h" pot="$21">Top pair, best kicker and a flush draw. The big blind checks, you bet $5, and they call.</Street>
              <Street name="Turn" board="Ts 6h 2h Kc" pot="$21">The king could have helped them. They check, and you check behind to keep the pot small with one pair.</Street>
              <Street name="River" board="Ts 6h 2h Kc 4c" pot="$35">They bet $7. You need to win one time in five, and you beat every ten with a worse kicker, so you call. They show 10♣ 9♣. Same pair, but your ace plays.</Street>
            </div>
          </Felt>
          <h2>What you can do on your turn</h2>
          <DataTable head={['Action', 'What it means']} rows={[
            ['Fold', 'Give up the hand. You lose only what you already put in.'],
            ['Check', 'Pass without betting. Only possible when nobody has bet on this round.'],
            ['Call', 'Match the current bet.'],
            ['Bet', 'Put in the first money on this round, at least one big blind.'],
            ['Raise', 'Increase the bet. The increase must be at least as big as the last one.'],
            ['All-in', 'Put in everything. You can win only as much from each player as you put in yourself; anything above that goes into a side pot between the others.']
          ]} />
          <p>No-limit means you may bet your whole stack at any time. That one rule is why position, stack sizes and pot odds matter so much in the lessons that follow.</p>
        </>
      },
      {
        id: 'hand-rankings',
        title: 'What beats what',
        body: () => <>
          <p>Rarer hands win. Learn this order first, until you can name your hand without thinking.</p>
          <Rankings />
          <h2>Kickers and split pots</h2>
          <p>Only five cards count. When two players have the same pair, the unpaired cards decide it, highest first. Suits never break a tie.</p>
          <Felt caption="Both have a pair of aces. The king beats the queen, so the first player wins.">
            <div className="flex flex-wrap gap-x-7 gap-y-3"><Deal hole="As Kd" holeLabel="Wins" size="sm" /><Deal hole="Ad Qc" holeLabel="Loses" size="sm" /><Deal board="Ah 9c 6d 4s 2h" size="sm" /></div>
          </Felt>
          <Felt caption="This one is a split pot. Both hands are aces and eights with the king on the board as fifth card, so the queen never plays.">
            <div className="flex flex-wrap gap-x-7 gap-y-3"><Deal hole="Ah Qc" holeLabel="Splits" size="sm" /><Deal hole="Ad 5d" holeLabel="Splits" size="sm" /><Deal board="As 8d 8c Kh 3s" size="sm" /></div>
          </Felt>
          <Practice />
          <Question deal={<><Deal hole="As 3s" /><Deal hole="9h 9d" holeLabel="Opponent" /><Deal board="9s 8s 4d 4c 2s" /></>} ask="Who wins?" options={['You, with a flush', 'Your opponent']} answer="Your opponent">
            Nines and the pair of fours on the board make a full house, which beats any flush. When the board pairs, a flush stops being close to unbeatable.
          </Question>
          <Question deal={<><Deal hole="Ac 2c" /><Deal hole="Ks Kd" holeLabel="Opponent" /><Deal board="Kh Qd Js Tc 9d" /></>} ask="Who wins?" options={['You', 'Your opponent', 'Split pot']} answer="You">
            Your ace makes a straight to the ace. Your opponent has three kings, but their best five cards are the king-high straight already on the board.
          </Question>
        </>
      },
      {
        id: 'position',
        title: 'Position',
        body: () => <>
          <p>Position is the order you act in. After the flop the button acts last on every street. By the time it is your turn there, everyone has already told you something: they bet, or they did not.</p>
          <p>That is worth real money. In last position you can take a free card when you want one, value bet more thinly because you saw them check, and bluff when they have shown weakness. Out of position you guess first and find out later.</p>
          <SeatMap />
          <h2>The seats, and what changes</h2>
          <DataTable head={['Seat', 'How to play it']} rows={[
            ['Early: UTG to UTG+2', 'Up to nine players still to act, so someone often has a real hand. Raise strong hands and fold the rest.'],
            ['Middle: MP, MP+1', 'Add more suited aces, suited broadway cards and middle pairs.'],
            ['Hijack and cutoff', 'Usually you can take the blinds or play the flop with position. Open up steadily.'],
            ['Button', 'The best seat. Raise almost half your hands when it is folded to you.'],
            ['Small blind', 'You act first on every later street. Raise or fold when it is folded to you; be picky when someone has raised.'],
            ['Big blind', 'You already paid, so calling a raise is cheap and you defend a lot of hands. You still play out of position.']
          ]} />
          <p>The table labels change when fewer people play. What counts is how many players act after you: two seats from the button is the same spot at a six-handed table as at a full one.</p>
          <Practice />
          <Spot id="open-early" />
          <Spot id="open-button" />
        </>
      }
    ]
  },
  {
    title: 'Before the flop',
    blurb: 'Which hands to raise, call and fold from every seat. This is where most players gain the most, fastest.',
    lessons: [
      {
        id: 'opening',
        title: 'Opening the pot',
        body: () => <>
          <p>When everyone before you has folded, raise or fold. Just calling the big blind, known as limping, lets the blinds in cheaply and throws away your chance to win the pot on the spot.</p>
          <p>These are the charts the coach uses at a full table with 100 big blinds. Choose a seat, then hover over or tap a hand.</p>
          <RangeExplorer kind="open" />
          <h2>How to remember it</h2>
          <ul>
            <li><strong>Pairs</strong> can make a set, so they start early: sevens and better from the first seat, every pair from the cutoff.</li>
            <li><strong>Suited beats offsuit</strong> by more than it looks. Being suited adds only 2 to 4 points of equity, but it lets you keep playing on far more flops. Any suited ace opens from the hijack; most offsuit aces do not.</li>
            <li><strong>Big offsuit cards</strong> need company. Ace-king and ace-queen go from anywhere. King-jack waits for late middle position, and king-ten for the cutoff.</li>
            <li><strong>Weak aces are the classic trap.</strong> With A-6 offsuit you win small pots when an ace flops and lose big ones to better aces.</li>
          </ul>
          <h2>How much to raise</h2>
          <DataTable head={['Situation', 'Raise to', 'At $1/$2']} numeric={[2]} rows={[
            ['Folded to you', '2.5 big blinds', '$5'],
            ['From the small blind', '3 big blinds', '$6'],
            ['Someone limped', '2.5 big blinds, plus 1 for each limper', '$7 for one limper']
          ]} />
          <p>Use the same size with every hand you open. If aces get a bigger raise than eight-seven, anyone watching will notice.</p>
          <Practice />
          <Spot id="open-ace" />
        </>
      },
      {
        id: 'facing-a-raise',
        title: 'Facing a raise',
        body: () => <>
          <p>The moment someone raises, your hand gets worse. You are no longer up against random cards but against what that player raises from that seat. King-ten is a fine open from the cutoff, and a clear fold in the same seat after a raise from under the gun.</p>
          <p>So look at who raised before you look at what you have. A raise from under the gun means about 11% of hands. A raise from the button means 44%.</p>
          <RangeExplorer kind="defend" />
          <h2>Call or re-raise?</h2>
          <p><strong>Re-raise your best hands.</strong> Queens, kings, aces and ace-king want a bigger pot against every opener. Against a late raise, add jacks, tens, ace-queen and good suited broadways.</p>
          <p><strong>Mix in a few bluffs.</strong> A-5 and A-4 suited are the usual choice. Your ace makes it less likely that they hold aces or ace-king, and when they call you can still make a flush or a straight.</p>
          <p><strong>Call with hands that play well</strong> but would only get action from better if you raised: middle pairs, suited broadways, suited connectors.</p>
          <p><strong>The big blind is different.</strong> You have already paid part of the price and nobody can raise behind you. Against a $5 button raise it costs $3 to play for an $11 pot, so you need about 27%, and nearly any suited hand has that.</p>
          <h2>How big to re-raise</h2>
          <DataTable head={['Your position after the flop', 'Re-raise to', 'Against a $5 raise']} numeric={[2]} rows={[
            ['You act last', '3 times their raise', '$15'],
            ['You act first', 'A little under 4 times', '$19']
          ]} caption="Go bigger out of position: you want fewer callers when you will have to act first." />
          <Practice />
          <Spot id="utg-fold" />
          <Spot id="threebet" />
          <Spot id="bb-defend" />
        </>
      },
      {
        id: 'reraised-pots',
        title: 'Re-raises and short stacks',
        body: () => <>
          <h2>You raised and got re-raised</h2>
          <p>Most of your opening range is now a fold, and that is normal. Continue with roughly the best 10% of all hands, less against somebody who hardly ever re-raises.</p>
          <DataTable head={['Your hand', 'What to do']} rows={[
            ['AA, KK, QQ, AK', 'Usually raise again, to about 2.3 times their re-raise.'],
            ['JJ, TT, AQ, suited broadways', 'Mostly call. Raising folds out what you beat.'],
            ['A5 or A4 suited', 'Sometimes raise as a bluff, otherwise call or fold.'],
            ['Everything else', 'Fold. It costs 2.5 big blinds, and calling to find out usually costs more.']
          ]} />
          <h2>When your stack is small</h2>
          <p>With 12 big blinds or fewer, a normal raise commits so much of your stack that you cannot sensibly fold afterwards. So skip the middle step: go all-in or fold. You collect the blinds when everyone folds and see all five cards when someone calls.</p>
          <DataTable head={['Seat, with 10 big blinds', 'Shove about', 'Roughly']} numeric={[1]} rows={[
            ['Early', '12% of hands', '88 and better, good aces, KQ suited'],
            ['Middle', '16%', 'Add 66, A9 offsuit, QJ suited'],
            ['Cutoff', '27%', '33 and better, nearly all aces, KJ, QJ'],
            ['Button', '40%', 'Nearly any pair, ace or good king'],
            ['Small blind', '60%', 'Only one player left to get past']
          ]} caption="Raw strength counts for more here than how a hand plays later, because there is no later. That is why offsuit aces move up." />
          <h2>Calling an all-in</h2>
          <p>Once a large part of your stack is at stake, forget the charts and compare two numbers: the equity you need and the equity you have against the hands they would do this with. The <Link to="/guide/pot-odds">pot odds lesson</Link> shows how to get the first, and the <Link to="/guide/equity">equity lesson</Link> the second.</p>
          <Practice />
          <Spot id="shove" />
        </>
      }
    ]
  },
  {
    title: 'The numbers',
    blurb: 'Four short calculations cover almost every decision. None needs more than times tables.',
    lessons: [
      {
        id: 'pot-odds',
        title: 'Pot odds',
        body: () => <>
          <p>Pot odds answer one question: how often do I have to win for this call to pay? Divide what you must call by the size of the pot <em>after</em> you call.</p>
          <Felt>
            <div className="text-center">
              <div className="text-[15px] text-ivory/80">The pot is $40. They bet $20. You must call $20 for a final pot of $80.</div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums">$20 ÷ $80 = 25%</div>
            </div>
          </Felt>
          <p>If you win more than one time in four, calling makes money. You will still lose most of the time, and that is fine: the pots you win are bigger than the calls you lose.</p>
          <h2>Try any size</h2>
          <OddsCalculator />
          <p>The bigger the bet, the better your hand has to be. But notice how slowly it climbs: even a bet of twice the pot asks for only 40%.</p>
          <h2>Worth memorising</h2>
          <DataTable head={['They bet', 'You need', 'As odds']} numeric={[1, 2]} rows={[
            ['A quarter of the pot', '17%', '5 to 1'], ['A third', '20%', '4 to 1'], ['Half', '25%', '3 to 1'],
            ['Two thirds', '29%', '2.5 to 1'], ['Three quarters', '30%', '2.3 to 1'], ['The pot', '33%', '2 to 1'], ['Twice the pot', '40%', '1.5 to 1']
          ]} />
          <Practice />
          <Question ask="The pot is $60 and your opponent bets $30. What do you need to call?" options={['20%', '25%', '33%', '50%']} answer="25%">
            You pay $30, and the final pot is $60 + $30 + $30 = $120. That is one quarter. Half-pot bets always come to 25%, whatever the stakes.
          </Question>
          <Spot id="river-price" />
        </>
      },
      {
        id: 'outs',
        title: 'Counting outs',
        body: () => <>
          <p>An out is a card that turns a losing hand into a winning one. Count your outs, and a shortcut gives your chances:</p>
          <Felt>
            <div className="grid gap-4 text-center sm:grid-cols-2">
              <div><div className="font-display text-3xl font-semibold">Outs × 2</div><div className="mt-1 text-[15px] text-ivory/80">Percent chance on the next card</div></div>
              <div><div className="font-display text-3xl font-semibold">Outs × 4</div><div className="mt-1 text-[15px] text-ivory/80">Percent chance by the river, from the flop</div></div>
            </div>
          </Felt>
          <DataTable head={['You have', 'Outs', 'Next card', 'By the river']} numeric={[1, 2, 3]} rows={[
            ['Straight and flush draw', '15', '32%', '54%'],
            ['Flush draw and one overcard', '12', '26%', '45%'],
            ['Flush draw', '9', '19%', '35%'],
            ['Open-ended straight draw', '8', '17%', '31%'],
            ['Two overcards', '6', '13%', '24%'],
            ['Pair, needing two pair or trips', '5', '11%', '20%'],
            ['Gutshot straight draw', '4', '9%', '17%'],
            ['Pair, needing a set', '2', '4%', '8%']
          ]} caption="Exact figures from the flop. The shortcut is within a point or two up to nine outs; with 12 or more it runs a little high." />
          <h2>Which column to use</h2>
          <p>Use the next-card column unless the call puts you or your opponent all-in. The 35% for a flush draw assumes you see both cards, and a second bet on the turn usually has to be paid for too.</p>
          <h2>Not every out is clean</h2>
          <Felt caption="You need a jack or a six. The jack of hearts and six of hearts put a third heart on the board, so count six solid outs and two doubtful ones.">
            <Deal hole="Ts 9s" board="8h 7h 2c" />
          </Felt>
          <p>Take away outs that could give someone a better hand. Overcards are the usual trap: with ace-jack on a 9-6-3 flop, a jack gives you top pair but still loses to an overpair of queens.</p>
          <Practice />
          <Question deal={<Deal hole="Qs Js" board="Ts 9d 3s" />} ask="How many cards give you a straight or a flush?" options={['9', '12', '15', '17']} answer="15">
            Nine spades, four kings and four eights make 17, but the king and eight of spades were counted twice. That leaves 15, enough to be the favourite over a single pair.
          </Question>
          <Spot id="flush-big" />
          <Spot id="flush-small" />
        </>
      },
      {
        id: 'equity',
        title: 'Equity',
        body: () => <>
          <p>Equity is your share of the pot if no more betting took place. If you win 80% of the time, 80% of the pot is yours on average. It is the number you compare with pot odds.</p>
          <h2>All-in before the flop</h2>
          <Matchups rows={[
            { a: 'As Ah', b: 'Kd Kc', pct: 81, note: 'Big pair against smaller pair' },
            { a: 'As Ah', b: '8d 7d', pct: 77, note: 'Aces against a suited connector' },
            { a: 'As Kd', b: 'Ah Qc', pct: 74, note: 'Same ace, better kicker' },
            { a: 'As Kd', b: '7h 2c', pct: 67, note: 'Two high cards against two low' },
            { a: 'Ah Kd', b: 'Js Ts', pct: 59, note: 'Two high cards against suited connectors' },
            { a: '7s 7h', b: 'Ad Kc', pct: 55, note: 'Pair against two overcards' }
          ]} caption="Includes ties, counted as half." />
          <p>Three patterns cover most of it. A pair over a smaller pair is about 80%. Sharing a card with a better kicker is about 74%. A pair against two higher cards is close to even.</p>
          <p>The other surprise is how rarely anyone is crushed. Even seven-deuce wins a third of the time against ace-king, so losing with the better hand is an ordinary part of the game.</p>
          <h2>On the flop</h2>
          <Matchups rows={[
            { a: '7s 7h', b: 'Ad Ac', board: 'Kd 7c 2h', pct: 91, note: 'Set against an overpair' },
            { a: '8h 7h', b: 'As Ac', board: '9h 6h 2c', pct: 56, note: 'Big draw against an overpair' },
            { a: 'Ah 5h', b: 'Ks Qd', board: 'Kh 8h 3c', pct: 46, note: 'Flush draw and overcard against top pair' },
            { a: 'As Kd', b: '8c 7c', board: '8h 5d 2s', pct: 24, note: 'Two overcards against a pair' }
          ]} />
          <h2>Against a range, not a hand</h2>
          <p>You never know the exact cards, so the equity that matters is your average against everything they could hold. The coach works it out by dealing the hand out thousands of times against the range each opponent has shown. At the table, a rough version does the job: list what beats you, list what you beat, and ask which list is longer.</p>
          <Practice />
          <Question ask="You have queens and get all-in before the flop against ace-king offsuit. How often do you win?" options={['About 43%', 'About 57%', 'About 70%', 'About 80%']} answer="About 57%">
            People call it a coin flip, but the pair is a clear favourite. Against ace-king suited it is about 54%.
          </Question>
        </>
      },
      {
        id: 'expected-value',
        title: 'Expected value',
        body: () => <>
          <p>Expected value, or EV, is what a decision earns on average if you could make it over and over. Every choice in poker comes down to picking the one with the highest EV.</p>
          <Felt caption="The pot is $40, they bet $20, and you win 30% of the time.">
            <div className="space-y-1.5 text-center text-[17px] tabular-nums">
              <div>30% of the time you win the $60 in the middle: <strong>+$18</strong></div>
              <div>70% of the time you lose your $20 call: <strong>−$14</strong></div>
              <div className="pt-1 font-display text-3xl font-semibold">EV = +$4</div>
            </div>
          </Felt>
          <p>You lose this pot seven times out of ten, and calling is still right. Make the call a hundred times and you are about $400 ahead. Folding is worth exactly zero: money already in the pot is not yours any more, so it should not influence the choice.</p>
          <h2>The same sum for a bluff</h2>
          <p>You bet $20 into a $40 pot with nothing, and they fold 40% of the time. You gain $40 four times in ten (+$16) and lose $20 six times in ten (−$12). The bluff earns $4 on average, although it fails more often than it works.</p>
          <p>A bluff needs to work as often as your bet divided by the bet plus the pot. For half pot that is one time in three.</p>
          <h2>Judge the decision, not the result</h2>
          <p>After a hand, ask whether the choice was good given what you knew. A good call that loses was still a good call. The coach works the same way: it grades what you did, not how the cards fell.</p>
          <Practice />
          <Question ask="The pot is $100. You bluff $50 on the river and expect a fold 40% of the time. Good bluff?" options={['Yes', 'No', 'Break even']} answer="Yes">
            It needs to work 50 ÷ 150, or 33%. At 40% you win $100 × 0.4 = $40 and lose $50 × 0.6 = $30, for a profit of $10 each time.
          </Question>
        </>
      }
    ]
  },
  {
    title: 'After the flop',
    blurb: 'Reading boards, choosing bet sizes, and getting paid when you have it.',
    lessons: [
      {
        id: 'reading-boards',
        title: 'Reading the board',
        body: () => <>
          <p>Before you think about your own hand, look at the board and ask who it helps. Two things matter: how connected it is, and whose range fits it.</p>
          <p><strong>Dry</strong> boards offer few draws. Whoever is ahead now will usually still be ahead on the river. <strong>Wet</strong> boards have straights and flushes everywhere, so hands change places and strong hands need to charge for cards.</p>
          <Felt caption="Read each one as the player who raised before the flop and was called by the big blind.">
            <div className="divide-y divide-ivory/15">
              <Texture name="Dry, high card" board="Kd 7s 2c">Yours. You have more kings and big pairs, and they miss most of the time. Bet often and small.</Texture>
              <Texture name="Ace high" board="As 8d 3c">Yours too. The big blind would have re-raised many of its best aces, so you hold more of the strong ones.</Texture>
              <Texture name="Paired" board="Qd Qc 5s">Hard for anyone to have hit. A small bet takes it down a lot.</Texture>
              <Texture name="Low and connected" board="7h 6s 5h">Theirs. They call with small suited cards and you mostly do not. Check more, and bet bigger when you do bet.</Texture>
              <Texture name="Middling and very wet" board="9s 8s 7d">Clearly theirs: straights, two pairs, pair-plus-draw. Slow down even with an overpair.</Texture>
              <Texture name="One suit" board="Jh 8h 4h">Anyone with one high heart is drawing. Without a heart of your own, keep the pot small.</Texture>
            </div>
          </Felt>
          <h2>Then watch the next card</h2>
          <p>A card changes a hand when it completes a draw, pairs the board or puts an overcard on it. An ace on the turn helps the player who raised before the flop. A third heart helps the player who has been calling. If nothing changed, neither did the story, and whoever was ahead still is.</p>
          <Practice />
          <Question ask="You raised under the gun and the big blind called. Which flop is best for your range?" options={['8-7-6, two spades', 'A-K-4, three suits', '5-5-4, two hearts']} answer="A-K-4, three suits">
            Your range is full of A-K, A-Q, aces and kings. The big blind would have re-raised most of those, so nearly all the very strong hands belong to you.
          </Question>
        </>
      },
      {
        id: 'continuation-bets',
        title: 'Continuation bets',
        body: () => <>
          <p>If you raised before the flop, a bet on the flop is called a continuation bet. It works because two unpaired cards miss the flop about two times in three, and your raise already said you had something.</p>
          <p>It stops working when it becomes automatic. Good opponents call or raise when they know you always bet.</p>
          <DataTable head={['Your hand', 'On a dry board', 'On a wet board']} rows={[
            ['Top pair or better', 'Bet around 40% of the pot', 'Bet around 65 to 75%, and charge the draws'],
            ['Middle pair, ace high', 'Bet a third sometimes, check more often', 'Mostly check'],
            ['A strong draw', 'Rarely comes up', 'Bet more than half the time, around 60% of the pot'],
            ['Nothing', 'Bet small about half the time', 'Mostly check and give up']
          ]} caption="This is how the coach plays against one opponent when it raised before the flop." />
          <h2>When to hold back</h2>
          <ul>
            <li><strong>Several opponents.</strong> Each one has to fold for a bluff to work. If each folds half the time, two fold together only a quarter of the time. Against three or more, bet hands, not hopes.</li>
            <li><strong>Boards that fit them better,</strong> such as 9-8-7 or 7-6-5.</li>
            <li><strong>Middling hands.</strong> With second pair, better hands call and worse hands fold. Checking keeps the pot small and lets them bluff.</li>
          </ul>
          <h2>They called. Now what?</h2>
          <p>Bet the turn again when you have a strong hand, when you picked up a draw, or when the new card favours you, such as an ace or king. With none of those, check. Firing again because you already started is how small losses turn into large ones.</p>
          <Practice />
          <Spot id="cbet-wet" />
        </>
      },
      {
        id: 'bet-sizing',
        title: 'Bet sizing',
        body: () => <>
          <p>Decide why you are betting, and the size follows. A bet for value should be the most that worse hands will call. A bluff should be the least that gets the job done, in a size you would also use with a real hand.</p>
          <DataTable head={['Size', 'Good for', 'A bluff must work']} numeric={[2]} rows={[
            ['A third of the pot', 'Dry flops, thin value, betting a wide range', '25%'],
            ['Half', 'Medium-strength value, most rivers with one good pair', '33%'],
            ['Two thirds to three quarters', 'Wet boards, strong hands, big draws', '40 to 43%'],
            ['The pot or more', 'Very strong hands and bluffs, when they cannot have the best hands themselves', '50% or more']
          ]} />
          <h2>Pots grow faster than you expect</h2>
          <p>Each bet makes the next one bigger. Start with an $11 pot, have both players put in the same share on every street, and look where you end up:</p>
          <DataTable head={['Bet on every street', 'Flop', 'Turn', 'River', 'Final pot']} numeric={[1, 2, 3, 4]} rows={[
            ['A third of the pot', '$4', '$6', '$10', '$51'],
            ['Two thirds', '$7', '$17', '$40', '$140'],
            ['The pot', '$11', '$33', '$99', '$297']
          ]} caption="Rounded to the nearest dollar." />
          <p>So plan from the river backwards. Say you flop a set with $195 behind. Even three pot-sized bets put in only $143 of it, so winning the whole stack takes a raise somewhere or bets a little over the pot. Start with a third of the pot and you will win about $20.</p>
          <h2>Common sizing leaks</h2>
          <ul>
            <li><strong>Small with good hands, big with bluffs,</strong> or the other way round. Once someone spots the pattern they can read your cards from your chips.</li>
            <li><strong>Betting a dollar amount instead of a fraction.</strong> $10 is a real bet into $15 and a rounding error into $90.</li>
            <li><strong>Betting so much that only better hands call.</strong> On the river, picture the worst hand that would pay you before you pick a size.</li>
          </ul>
          <Practice />
          <Spot id="value-river" />
        </>
      },
      {
        id: 'draws',
        title: 'Playing draws',
        body: () => <>
          <p>You can win with a draw in two ways: hit it, or make them fold first. Calling uses only the first. Betting uses both, and a bet that has outs when it gets called is a <strong>semi-bluff</strong>.</p>
          <Felt caption="Fifteen outs. This hand is a 56% favourite over a pair of aces, so there is nothing to be shy about.">
            <Deal hole="8h 7h" board="9h 6h 2c" />
          </Felt>
          <h2>Bet, call or fold</h2>
          <DataTable head={['Draw', 'Plan']} rows={[
            ['Straight and flush draw together', 'Bet and raise. You are happy to get all-in on the flop.'],
            ['Flush draw or open-ended straight draw', 'Bet a little over half the time when checked to. Facing a bet, call if the price is close, and raise now and then.'],
            ['Gutshot', 'Fold to big bets. Four outs is 9% on the next card. It makes a good bluff on boards that suit you.'],
            ['Any draw on the river that missed', 'It is just a weak hand now. Bluff with it or give up; never call with it.']
          ]} />
          <h2>Implied odds</h2>
          <p>Sometimes the price is slightly wrong but calling is right, because you will win more after you hit. To check, work out how much extra you would need to win.</p>
          <p>Say you have a flush draw on the turn, the pot is $60 including their $20 bet, and you must call $20. You hit 20% of the time, so you need to win $80 each time you do, to pay for the four times you miss. The pot holds $60. Can you expect to win another $20 on the river? Against a player with top pair and $100 behind, usually yes. Against one with $5 left, no.</p>
          <p>Implied odds shrink when the draw is obvious (four hearts on the board), when it is not to the best hand, and when you are out of position.</p>
          <p>The opposite exists too. A small flush can hit and still lose a big pot to a bigger one, which is why ace-high flush draws are worth so much more than nine-high ones.</p>
          <Practice />
          <Question ask="You have a gutshot and nothing else on the turn. The pot is $30, they bet $25, and there is $40 left behind. Call?" options={['Call', 'Fold']} answer="Fold">
            You hit four times in 46, or 9%. You need $25 out of $80, or 31%. Even winning their last $40 every time you hit does not come close.
          </Question>
        </>
      },
      {
        id: 'river',
        title: 'The river',
        body: () => <>
          <p>No more cards are coming, so equity is no longer about improving. Either your hand is best or it is not. Every river bet is one of two things: a <strong>value bet</strong>, hoping to be called by worse, or a <strong>bluff</strong>, hoping to fold out better. If it is neither, check.</p>
          <h2>Betting for value</h2>
          <p>Ask how often you win <em>when you are called</em>, not how often you are ahead now. If they call and you win more than half of those times, a bet makes money. Most players miss value here, checking top pair because something might have got there. The coach bets around 80% of the pot with very strong hands and about half with good ones.</p>
          <h2>Bluffing</h2>
          <p>Bluff with hands that cannot win by checking. A missed draw is ideal; a small pair is not, because it sometimes wins for free. Your bets should also tell a story that makes sense from the start. If you would not have played a flush this way, the third heart will not scare anyone.</p>
          <h2>Calling a bet</h2>
          <p>A hand that beats only bluffs is a bluff-catcher, and it does not matter whether it is second pair or an overpair. Count combinations:</p>
          <Felt>
            <div className="text-center">
              <div className="text-[15px] text-ivory/80">They bet the pot, so you need 33%. You can think of 20 combinations that beat you and 12 missed draws.</div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums">12 ÷ 32 = 37%. Call.</div>
            </div>
          </Felt>
          <p>Be honest about whether this player would bluff with all twelve. Many people bluff the river far less than they should, and against them a big river bet, and a river raise above all, is a fold with one pair.</p>
          <Practice />
          <Spot id="aces-fold" />
          <Question ask="You have third pair on the river and it is checked to you. Better hands will call a bet and worse hands will fold. What now?" options={['Bet for value', 'Bet as a bluff', 'Check']} answer="Check">
            A bet gains nothing from worse hands and loses to better ones. You have something that wins at showdown some of the time, so take the free showdown.
          </Question>
        </>
      }
    ]
  },
  {
    title: 'Thinking deeper',
    blurb: 'Ranges, balance, stack depth, and how to beat the ten characters at this table.',
    lessons: [
      {
        id: 'ranges',
        title: 'Thinking in ranges',
        body: () => <>
          <p>Trying to guess your opponent's exact hand is a losing game. Instead, keep a list of everything they could have, and cross hands off as they act. That list is their range.</p>
          <h2>Start with the seat, then narrow</h2>
          <p>Say the cutoff raises, you call on the button, and the flop comes K♦ 8♠ 3♣.</p>
          <DataTable head={['They', 'What it tells you']} rows={[
            ['Raise from the cutoff', 'About 27% of hands: every pair, every suited ace, most broadway cards.'],
            ['Bet the flop small', 'Not much. Most of that range bets here, so hardly anything is crossed off.'],
            ['Bet the turn big', 'Now it narrows. Ace-queen and small pairs mostly stop. Kings and sets carry on, with a few bluffs.'],
            ['Bet the river big', 'Strong kings and better, or a bluff. The middle has gone.']
          ]} />
          <p>The more money goes in, the stronger and more extreme a range becomes. Second pair is a good hand on the flop and often a poor one by the river, though its cards have not changed.</p>
          <h2>Counting combinations</h2>
          <p>Hands are not equally likely. There are six ways to hold any pair and sixteen to hold any two different ranks: four suited, twelve offsuit.</p>
          <p>Cards you can see remove some of them. On a king-high flop there are three kings left, so only three ways to have a set of kings, against twelve ways to have ace-king. If you hold an ace yourself, ace-king drops from twelve to nine.</p>
          <p>That effect is called a <strong>blocker</strong>. Holding the ace of spades on a three-spade board means nobody else can have the best flush, which makes your own big bet much easier to believe.</p>
          <h2>Your range counts too</h2>
          <p>Your opponent is reading you in the same way. Before a big bet, ask what else you would play like this. If the answer is only monsters, they can fold everything; if it is only bluffs, they can call.</p>
          <Practice />
          <Question ask="Before any cards are seen, which can your opponent hold in more ways?" options={['Pocket aces', 'Ace-king suited', 'Ace-king offsuit']} answer="Ace-king offsuit">
            Twelve ways, against six for aces and four for ace-king suited. When someone could have either aces or ace-king, ace-king is nearly three times as likely.
          </Question>
        </>
      },
      {
        id: 'gto',
        title: 'What GTO means',
        body: () => <>
          <p>GTO stands for game theory optimal. It describes a strategy that leaves opponents nothing to take advantage of. Heads-up, someone playing it cannot be beaten in the long run, whatever the other player does. With more players that guarantee no longer strictly holds, but it remains the best starting point against people you do not know.</p>
          <p>Think of a penalty taker who always shoots left. However good the shot, the keeper learns to dive left. Going both ways, in the right proportion, is stronger than either alone.</p>
          <h2>Balance on the river</h2>
          <p>If you bet the pot, your opponent needs to win a third of the time to call. So if a third of your bets are bluffs, calling and folding come out the same for them, and they can do nothing right. The bigger the bet, the more bluffs you can include.</p>
          <DataTable head={['River bet', 'Share of bluffs', 'In practice']} numeric={[1]} rows={[
            ['A third of the pot', '20%', '1 bluff for every 4 value bets'],
            ['Half', '25%', '1 for every 3'],
            ['The pot', '33%', '1 for every 2'],
            ['Twice the pot', '40%', '2 for every 3']
          ]} />
          <h2>Not folding too much</h2>
          <p>The other side is defence. If someone bets the pot and you fold more than half the time, they profit by betting any two cards. Against half pot you need to continue with about two thirds of your range. You do not have to be exact: just notice when you are folding to every bet.</p>
          <h2>Why the coach shows percentages</h2>
          <p>In many spots two plays earn about the same, and doing both keeps you hard to read. When the panel says call 78%, raise 22%, either is fine. Take the bigger number if you are unsure. A play that shows 2% or nothing at all is a mistake.</p>
          <p>The coach is an approximation. It works from ranges, equity, pot odds and board texture, and it is not a full solver, so treat its close calls as close.</p>
          <Practice />
          <Question ask="You bet the size of the pot on the river with 10 value hands. How many bluffs make you balanced?" options={['2', '5', '10', '20']} answer="5">
            One bluff for every two value bets. That makes 5 of your 15 bets a bluff, exactly the 33% your opponent needs to break even on a call.
          </Question>
        </>
      },
      {
        id: 'opponents',
        title: 'Beating your opponents',
        body: () => <>
          <p>Balance protects you. Profit comes from noticing what someone does wrong and leaning into it. After eight hands, three numbers appear beside each opponent, in this order:</p>
          <DataTable head={['Number', 'What it counts', 'Low', 'High']} rows={[
            ['VPIP', 'How often they choose to put money in before the flop', 'Under 15: only good hands', 'Over 35: almost anything'],
            ['PFR', 'How often they raise before the flop', 'Far below VPIP: they mostly call', 'Close to VPIP: raise or fold'],
            ['AF', 'Bets and raises for each call', 'Under 1: passive, so believe their bets', 'Over 2.5: aggressive, so call more']
          ]} caption="Wait for 30 or so hands before you trust them. Eight hands is a hint." />
          <h2>The four types</h2>
          <DataTable head={['Type', 'How to beat them']} rows={[
            ['Plays few hands, folds a lot', 'Raise their blinds. Bluff once and give up if they call. When they raise you, fold good hands without regret.'],
            ['Plays many hands, calls a lot', 'Never bluff. Bet every good hand, bigger and one street longer than feels natural.'],
            ['Plays many hands, bets a lot', 'Wait for a decent pair and let them do the betting. Call down more, raise less.'],
            ['Solid all round', 'Play the charts, stay out of their way without position, and look for softer seats.']
          ]} />
          <h2>Who you are up against here</h2>
          <DataTable head={['Player', 'VPIP / PFR', 'Adjustment']} rows={[
            ['Calling Carl', '49 / 7', 'Value bet relentlessly. Do not bluff. A raise means a very strong hand.'],
            ['Loose Rec', '41 / 12', 'Bet good pairs for three streets. Isolate with a bigger raise when they limp.'],
            ['The Maniac', '46 / 35', 'Top pair is a strong hand here. Call, and re-raise wider before the flop.'],
            ['LAG Shark', '32 / 24', 'Re-raise more for value and do not fold every time you are bet at.'],
            ['Aggro Pro', '24 / 18', 'Bets bigger and bluffs more than most. Call with your good bluff-catchers.'],
            ['Trappy Mike', '24 / 10', 'A check here is not weakness. Bet your strong hands, and slow down when a quiet hand suddenly raises.'],
            ['GTO Bot', '18 / 11', 'Balanced, with no big leaks. Play your own game.'],
            ['Elite Hybrid', '18 / 11', 'Starts balanced, then adjusts to you.'],
            ['Nit Reg', '10 / 7', 'Steal the blinds. Fold when they raise back.'],
            ['The Rock', '9 / 5', 'The same, only more so. A big bet means a big hand.']
          ]} caption="Typical figures at a full table. Yours will vary, especially early in a session." />
          <h2>They watch you too</h2>
          <p>Aggro Pro, Trappy Mike, Elite Hybrid and LAG Shark adapt. Fold to more than about 55% of bets after the flop and they start bluffing you more. Fold to fewer than 35% and they stop bluffing and bet their good hands bigger. If the bets suddenly feel relentless, look at how often you have been folding.</p>
          <Practice />
          <Question ask="It is the river and your flush draw missed. Your opponent runs at 49 / 7 with an AF of 0.4. Bluff?" options={['Yes, a big one', 'Yes, a small one', 'No']} answer="No">
            This player calls with anything. The bluff loses, and you would have been paid in full if the flush had come. Save the money for a hand they will pay off.
          </Question>
        </>
      },
      {
        id: 'spr',
        title: 'Stack-to-pot ratio',
        body: () => <>
          <p>How strong a hand has to be to go all-in depends on how much is left to play for. Divide the smaller remaining stack by the pot on the flop. That is the stack-to-pot ratio, or SPR.</p>
          <DataTable head={['SPR on the flop', 'How it plays', 'Happy to get all-in with']} rows={[
            ['Under 3', 'One or two bets and it is all in', 'Top pair, overpairs, strong draws'],
            ['3 to 7', 'Two or three normal bets', 'Top pair with a top kicker, usually; two pair and better, always'],
            ['7 to 13', 'Three big bets', 'Two pair and sets; one pair wants a smaller pot'],
            ['Over 13', 'Plenty of room to lose a lot', 'Sets, straights and flushes, and not the weak ones']
          ]} />
          <h2>Where the number comes from</h2>
          <DataTable head={['Pot type, button against big blind', '100 big blinds', '200', '300']} numeric={[1, 2, 3]} rows={[
            ['One raise and a call', '18', '36', '54'],
            ['Re-raised and called', '4.6', '10', '15'],
            ['Four-bet and called', '1.8', '4.0', '6.3']
          ]} caption="With the coach's usual raise sizes." />
          <p>So the bets before the flop decide how the rest of the hand plays. Ace-king and big pairs like re-raised pots, where top pair is enough. Small pairs and suited connectors like a single raise, with a lot of money behind for when they hit.</p>
          <Practice />
          <Question deal={<Deal hole="As Qd" board="Qh 7c 3s" />} ask="The pot is $40 and both of you have $60 left. They bet $20. What is your plan?" options={['Fold to more pressure', 'Get the money in']} answer="Get the money in">
            The SPR is 1.5. Top pair with the best kicker beats most of what puts money in here, and you will not be able to fold later anyway. With $600 behind, the same hand would call and stay careful.
          </Question>
        </>
      },
      {
        id: 'deep-stacks',
        title: 'Playing deep',
        body: () => <>
          <p>At 200 or 300 big blinds, the blinds hardly matter and the stacks matter a great deal. The hands that win everything are the ones that make the best possible straight, flush or full house. One pair wins small pots and loses big ones.</p>
          <DataTable head={['Goes up in value', 'Goes down in value']} rows={[
            ['Small pairs, which can flop a set', 'Offsuit broadway hands such as K-J and Q-T'],
            ['Suited aces, which make the best flush', 'Small flush draws, which can lose everything to a bigger one'],
            ['Suited connectors, with position', 'Any hand out of position'],
            ['Position itself', 'Top pair as a hand to play for stacks']
          ]} />
          <h2>Small pairs</h2>
          <p>You flop a set or better 11.8% of the time, about once in eight and a half. If you pay $5 to call, you need to win roughly $38 on average when you hit, just to break even on the misses. You will not get paid every time, so you want a good deal more than that behind.</p>
          <p>As a rule, the coach calls with small pairs when the raise costs no more than about 3.5% of the shorter stack, and up to 5% once stacks pass 150 big blinds. Remember that the shorter of the two stacks is the one that counts: your $600 is worth nothing extra against someone with $80.</p>
          <h2>Other changes</h2>
          <ul>
            <li><strong>Re-raise a little bigger, not smaller.</strong> Small re-raises give deep opponents the perfect price to chase the hands that beat you.</li>
            <li><strong>Defend the big blind with more suited hands,</strong> such as 5-3 and 7-4. Leave their offsuit cousins alone.</li>
            <li><strong>Plan three streets.</strong> After a single raise, pot-sized bets on the flop, turn and river put in about 72 big blinds. With 200 behind, winning a whole stack takes at least one raise, so raise your strongest hands early.</li>
            <li><strong>Let go of aces.</strong> When 200 big blinds go in on a coordinated board, one pair is almost never good, whichever pair it is.</li>
          </ul>
          <Practice />
          <Spot id="set-mine" />
          <Spot id="set-raise" />
        </>
      }
    ]
  },
  {
    title: 'Getting better',
    blurb: 'Keeping your head, and turning time at the table into progress.',
    lessons: [
      {
        id: 'mental-game',
        title: 'Swings, tilt and bankroll',
        body: () => <>
          <h2>How long bad luck lasts</h2>
          <p>Longer than feels fair. Take a strong winning player who makes five big blinds per hundred hands, with ordinary swings. Over 1,000 hands they still lose money about 43% of the time. Over 10,000 hands it is 29%. A losing week says very little about how you play, and so does a winning one.</p>
          <h2>Tilt</h2>
          <p>Tilt is any time feelings pick your action. It is not always anger. Common forms are chasing losses, playing more hands because you are bored, calling because you are tired of being pushed around, and going timid to protect a win.</p>
          <p>What helps is deciding in advance, while you are calm:</p>
          <ul>
            <li>Leave after losing a set amount. Three buy-ins is a sensible limit.</li>
            <li>After a painful hand, sit out one round before you play another.</li>
            <li>Say your reason before you act: "I am calling because I need 25% and have 35%." If you cannot finish the sentence, fold.</li>
            <li>Finish because of time or tiredness, never because of the score.</li>
          </ul>
          <h2>Bankroll, if you play for money</h2>
          <p>Keep poker money apart from money you live on, and only sit down with a small part of it. Twenty to thirty full buy-ins is a common guideline: for a $1/$2 game with $200 buy-ins, that is $4,000 to $6,000. Drop down a level when you fall below about fifteen. If playing stops being fun, or you find yourself hiding losses, stop and talk to someone.</p>
          <Practice />
          <Question ask="You get all-in with aces against kings and lose. What did you do wrong?" options={['Played too fast', 'Nothing', 'Should have folded']} answer="Nothing">
            You were about an 81% favourite, which means losing about one time in five. The only mistake available here is letting it change how you play the next hand.
          </Question>
        </>
      },
      {
        id: 'using-the-coach',
        title: 'Learning with the coach',
        body: () => <>
          <p>Reading teaches you the ideas. Playing with quick feedback makes them stick. Here is a routine that uses what this app does well.</p>
          <ol>
            <li><strong>Decide first, then ask.</strong> Pick your action and your reason, and only then press Hint (or the H key). If you look first, you are testing the coach and not yourself.</li>
            <li><strong>Open "Show the math and why".</strong> The number to look at is the gap between the equity you need and the equity you have. After a few hundred hands you will be guessing it to within five points.</li>
            <li><strong>Check Leaks in the menu.</strong> It groups your mistakes by type, such as calling when you should fold. Work on the top one until it moves down the list.</li>
            <li><strong>Replay the big pots.</strong> History keeps the hands you played, with an analysis of each. Your three biggest pots of the day teach more than the other hundred.</li>
          </ol>
          <h2>What the grades mean</h2>
          <DataTable head={['Grade', 'Meaning']} rows={[
            ['Good play', 'The best action, or so close that it makes no difference.'],
            ['Fine, but not the best', 'Part of a sound mix, or the right action with an odd bet size.'],
            ['Could be better', 'Rarely right. Look at why.'],
            ['Mistake', 'A balanced player would almost never do this.']
          ]} />
          <h2>What to work on, in order</h2>
          <DataTable head={['When you…', 'Work on']} rows={[
            ['Are new to the game', <Link to="/guide/opening">Opening hands</Link>],
            ['Lose with good-looking hands before the flop', <Link to="/guide/facing-a-raise">Facing a raise</Link>],
            ['Call too much', <Link to="/guide/pot-odds">Pot odds</Link>],
            ['Win small pots and lose big ones', <Link to="/guide/spr">Stack-to-pot ratio</Link>],
            ['Get stuck around break even', <Link to="/guide/opponents">Beating your opponents</Link>]
          ]} />
          <p>A good first goal is two hundred hands in which you play no hand outside the opening charts. It feels slow, and it fixes more than any other single change.</p>
        </>
      }
    ]
  },
  {
    title: 'Reference',
    blurb: 'Keep these open in a second window while you play.',
    lessons: [
      {
        id: 'cheat-sheet',
        title: 'Cheat sheet',
        body: () => <>
          <h2>Open when it is folded to you</h2>
          <DataTable head={['Seat', 'Share', 'Starts at about']} numeric={[1]} rows={[
            ['UTG', '11%', '77, A9 suited, A5 suited, KT suited, QT suited, JT suited, AJ, KQ'],
            ['Middle', '15%', '55, most suited aces, K9 suited, 98 suited, AT, KQ'],
            ['Hijack', '22%', '33, any suited ace, K7 suited, T8 suited, AT, KJ, QJ'],
            ['Cutoff', '27%', '22, K6 suited, Q8 suited, 54 suited, AT, KT, QT, JT'],
            ['Button', '44%', '22, any suited king, most suited cards, A3, K9, Q9, J9, 98'],
            ['Small blind', '38%', '22, any suited king, A7, K9, Q9, T9']
          ]} caption="Hands without a suit are offsuit. The full charts are in Opening the pot." />
          <h2>Bet sizes</h2>
          <DataTable head={['Spot', 'Size']} rows={[
            ['Open', '2.5 big blinds, 3 from the small blind, plus 1 per limper'],
            ['Re-raise', '3 times their raise in position, just under 4 times out of position'],
            ['Raise a re-raise', 'About 2.3 times'],
            ['Bet a dry flop', 'A third to 40% of the pot'],
            ['Bet a wet flop', 'Two thirds to three quarters'],
            ['River, strong hand', 'About 80%'],
            ['Under 12 big blinds', 'All-in or fold']
          ]} />
          <h2>Price of a call and of a bluff</h2>
          <DataTable head={['Bet', 'Equity to call', 'Bluff must work', 'Defend at least']} numeric={[1, 2, 3]} rows={[
            ['A third', '20%', '25%', '75%'], ['Half', '25%', '33%', '67%'], ['Two thirds', '29%', '40%', '60%'],
            ['Three quarters', '30%', '43%', '57%'], ['The pot', '33%', '50%', '50%'], ['Twice the pot', '40%', '67%', '33%']
          ]} />
          <h2>Draws</h2>
          <DataTable head={['Draw', 'Outs', 'Next card', 'By the river']} numeric={[1, 2, 3]} rows={[
            ['Straight and flush', '15', '32%', '54%'], ['Flush', '9', '19%', '35%'], ['Open-ended straight', '8', '17%', '31%'], ['Two overcards', '6', '13%', '24%'], ['Gutshot', '4', '9%', '17%']
          ]} />
          <h2>How often it happens</h2>
          <DataTable head={['Event', 'Chance']} numeric={[1]} rows={[
            ['You are dealt a pair', '5.9%, or 1 in 17'],
            ['You are dealt aces', '1 in 221'],
            ['A pair flops a set or better', '11.8%'],
            ['Two unpaired cards flop a pair or better', '32%'],
            ['Two suited cards flop a flush draw', '10.9%'],
            ['An ace or king flops when you hold queens', '41%'],
            ['A higher card flops when you hold jacks', '57%']
          ]} />
        </>
      },
      {
        id: 'glossary',
        title: 'Glossary',
        body: () => <Glossary />
      }
    ]
  }
];

const TERMS = [
  ['Bluff-catcher', 'A hand that beats bluffs and loses to every value bet.'],
  ['Blocker', 'A card in your hand that makes certain hands less likely for others.'],
  ['Broadway', 'Any card from ten to ace.'],
  ['Button', 'The dealer position. Acts last on every street after the flop.'],
  ['Check-raise', 'To check, then raise when someone bets.'],
  ['Combination', 'One specific pair of cards. Ace-king has sixteen, a pair has six.'],
  ['Continuation bet', 'A flop bet by the player who raised before the flop.'],
  ['Cutoff', 'The seat to the right of the button.'],
  ['Dominated', 'Sharing a card with a hand that has a better kicker, like A-9 against A-K.'],
  ['Effective stack', 'The smaller of two stacks. The most that can be won or lost between them.'],
  ['Equity', 'Your share of the pot if all the cards were dealt with no more betting.'],
  ['EV', 'Expected value. What a decision earns on average.'],
  ['Fold equity', 'The part of a bet’s value that comes from the chance they fold.'],
  ['Four-bet', 'A raise of a re-raise.'],
  ['Gutshot', 'A straight draw that needs one exact rank, such as 9-8-6-5.'],
  ['Hijack', 'The seat to the right of the cutoff.'],
  ['Implied odds', 'What you expect to win later if you make your hand, on top of the pot now.'],
  ['Isolate', 'To raise so that you play against one weak player alone.'],
  ['Kicker', 'An unpaired card that breaks ties.'],
  ['Limp', 'To call the big blind before the flop without raising.'],
  ['MDF', 'Minimum defence frequency. How much of your range must continue so that bluffing you is not automatically profitable.'],
  ['Nuts', 'The best possible hand on this board.'],
  ['Offsuit', 'Two cards of different suits.'],
  ['Open', 'The first raise before the flop.'],
  ['Open-ended', 'A straight draw that can be completed at either end, such as 9-8-7-6.'],
  ['Out', 'A card that would give you the winning hand.'],
  ['Overpair', 'A pocket pair higher than every card on the board.'],
  ['Pot odds', 'The price of a call compared with the pot you could win.'],
  ['Range', 'Every hand a player could hold, given how they have played.'],
  ['Semi-bluff', 'A bet with a hand that is probably behind but can still improve.'],
  ['Set', 'Three of a kind made with a pocket pair.'],
  ['Showdown', 'When the remaining players show their cards after the river.'],
  ['SPR', 'Stack-to-pot ratio. The effective stack divided by the pot.'],
  ['Three-bet', 'A re-raise before the flop. The big blind counts as the first bet and the open as the second.'],
  ['Trips', 'Three of a kind made with one card in your hand and two on the board.'],
  ['Value bet', 'A bet that hopes to be called by a worse hand.'],
  ['VPIP', 'How often a player voluntarily puts money in before the flop.']
];

const Glossary = () => (
  <dl className="mt-6 grid gap-x-10 gap-y-4 sm:grid-cols-2">
    {TERMS.map(([term, meaning]) => (
      <div key={term}>
        <dt className="font-semibold g-strong">{term}</dt>
        <dd className="mt-0.5">{meaning}</dd>
      </div>
    ))}
  </dl>
);

export const LESSONS = CHAPTERS.flatMap((chapter, c) => chapter.lessons.map(lesson => ({ ...lesson, chapter: chapter.title, chapterIndex: c })));
