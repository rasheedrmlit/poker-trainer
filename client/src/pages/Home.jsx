import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from '../components/QRCode';
import Icon from '../components/Icon';
import { money, useCareer } from '../campaign/career';
import { art } from '../utils/art';

const STACK_TYPES = [
  { label: 'Short', desc: '50 BB', multiplier: 50 },
  { label: 'Standard', desc: '100 BB', multiplier: 100 },
  { label: 'Deep', desc: '200 BB', multiplier: 200 },
  { label: 'Ultra deep', desc: '300 BB', multiplier: 300 },
];

const BLIND_LEVELS = [
  { label: '0.50/1', sb: 0.5, bb: 1 },
  { label: '1/2', sb: 1, bb: 2 },
  { label: '1/3', sb: 1, bb: 3 },
  { label: '2/5', sb: 2, bb: 5 },
  { label: '5/10', sb: 5, bb: 10 },
  { label: '10/20', sb: 10, bb: 20 },
  { label: '25/50', sb: 25, bb: 50 },
];

/** A row of mutually exclusive choices. */
function Choices({ label, options, value, onChange, columns }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-gray-300">{label}</legend>
      <div className="grid gap-1 rounded-xl border border-white/10 bg-black/40 p-1" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {options.map((option, i) => (
          <button key={option.label} type="button" aria-pressed={value === i} onClick={() => onChange(i)}
            className={`rounded-lg px-1 py-1.5 text-center transition-colors ${value === i ? 'btn-gold' : 'text-ivory/80 hover:bg-white/10'}`}>
            <span className="block text-[13px] font-semibold leading-tight">{option.label}</span>
            {option.desc && <span className="block text-[11px] opacity-70">{option.desc}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Home({ playerName, setPlayerName }) {
  const navigate = useNavigate();
  const career = useCareer();
  const [name, setName] = useState(playerName);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [showJoin, setShowJoin] = useState(false);
  const [stackType, setStackType] = useState(1);
  const [blindLevel, setBlindLevel] = useState(1);
  const [customBuyIn, setCustomBuyIn] = useState('');
  const [shareLink, setShareLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [showMobileShare, setShowMobileShare] = useState(false);
  const [mobileCopied, setMobileCopied] = useState(false);

  const selectedStack = STACK_TYPES[stackType];
  const selectedBlinds = BLIND_LEVELS[blindLevel];
  const defaultBuyIn = selectedStack.multiplier * selectedBlinds.bb;
  const minBuyIn = selectedBlinds.bb * 10;
  const buyIn = customBuyIn ? Math.max(minBuyIn, parseInt(customBuyIn, 10) || defaultBuyIn) : defaultBuyIn;
  const effectiveBB = Math.round(buyIn / selectedBlinds.bb);

  const saveName = () => {
    const n = name.trim() || 'Player';
    setPlayerName(n);
    localStorage.setItem('poker_name', n);
    return n;
  };

  const getConfig = () => {
    return {
      startingStack: buyIn,
      smallBlind: selectedBlinds.sb,
      bigBlind: selectedBlinds.bb
    };
  };

  /** Ask the server for a table; returns its id, or null if that failed. */
  const openTable = async (path, body = {}) => {
    setLoading(true);
    setFailed(false);
    saveName();
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: getConfig(), ...body })
      });
      if (!res.ok) throw new Error(`Server answered ${res.status}`);
      return (await res.json()).tableId;
    } catch (e) {
      console.error(e);
      setFailed(true);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const startQuickPlay = async (aiCount) => {
    const id = await openTable('/api/quick-play', { aiCount });
    if (id) navigate(`/table/${id}`);
  };

  const startTraining = async () => {
    const id = await openTable('/api/training');
    if (id) navigate(`/table/${id}?training=1`);
  };

  // Shows the share link first instead of going straight to the table.
  const createMultiplayer = async () => {
    const id = await openTable('/api/tables');
    if (id) setShareLink(`${window.location.origin}/table/${id}`);
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const goToTable = () => {
    const tableId = shareLink.split('/table/')[1];
    if (tableId) navigate(`/table/${tableId}`);
  };

  // Detect if running as PWA
  const [showInstallTip, setShowInstallTip] = useState(false);

  useEffect(() => {
    const pwa = window.navigator.standalone || window.matchMedia('(display-mode: fullscreen)').matches || window.matchMedia('(display-mode: standalone)').matches;
    const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    setShowInstallTip(mobile && !pwa);
  }, []);

  const MOBILE_URL = 'https://poker-trainer-m544.onrender.com';

  const copyMobileLink = () => {
    navigator.clipboard?.writeText(MOBILE_URL);
    setMobileCopied(true);
    setTimeout(() => setMobileCopied(false), 2000);
  };

  const shareMobileLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Poker Trainer',
          text: 'Play No-Limit Hold\'em with AI coaching!',
          url: MOBILE_URL,
        });
      } catch (e) {
        // user cancelled share
      }
    } else {
      copyMobileLink();
    }
  };

  const joinMultiplayer = () => {
    if (joinCode.trim()) {
      saveName();
      // Support both full URLs and just the table code
      const code = joinCode.trim().includes('/table/')
        ? joinCode.trim().split('/table/')[1].split(/[?#/]/)[0]
        : joinCode.trim();
      navigate(`/table/${code}`);
    }
  };

  const link = 'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-300 hover:bg-white/10 hover:text-ivory';

  return (
    <div className="room h-full w-full overflow-y-auto bg-ink" style={{
      backgroundImage: `linear-gradient(90deg, #0d0c0b 0%, rgba(13,12,11,0.95) 26%, rgba(13,12,11,0.5) 40%, rgba(13,12,11,0) 54%), url(${art('hero')})`,
      backgroundSize: 'cover', backgroundPosition: 'right center'
    }}>
      <main className="home flex min-h-full flex-col justify-center gap-5 px-6 py-6 lg:px-16">
        <header>
          <h1 className="whitespace-nowrap font-display text-5xl font-semibold leading-none text-ivory lg:text-7xl">Poker Trainer</h1>
          <p className="mt-2 text-gray-300 lg:mt-3 lg:text-lg">No-Limit Hold’em, with a coach at your side.</p>
        </header>

        {showInstallTip && (
          <div className="flex items-start gap-3 rounded-xl border border-gold/35 bg-black/50 px-4 py-3 text-sm text-gray-300">
            <p className="flex-1">
              <strong className="text-gold">Play full screen.</strong>{' '}
              {/iPhone|iPad/i.test(navigator.userAgent)
                ? <>Tap Share, then Add to Home Screen.</>
                : <>Open the browser menu, then choose Install app or Add to Home Screen.</>}
            </p>
            <button aria-label="Dismiss" onClick={() => setShowInstallTip(false)} className="text-gray-400 hover:text-ivory"><Icon name="close" size={18} /></button>
          </div>
        )}

        <section className="setup space-y-3 lg:space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-300">Your name</span>
            <input type="text" value={name} maxLength={20} placeholder="Player" onChange={e => setName(e.target.value)}
              className="field w-full px-4 py-2.5 text-base" />
          </label>
          <Choices label="Stack depth" options={STACK_TYPES} value={stackType} onChange={setStackType} columns={4} />
          <Choices label="Blinds, in dollars" options={BLIND_LEVELS} value={blindLevel} onChange={setBlindLevel} columns={7} />
          <label className="flex items-center gap-3 text-sm text-gray-300">
            <span className="shrink-0 font-medium">Buy-in</span>
            <span className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input type="number" min={minBuyIn} value={customBuyIn} placeholder={defaultBuyIn}
                onChange={e => setCustomBuyIn(e.target.value)} className="field w-28 py-1.5 pl-6 pr-2 tabular-nums" />
            </span>
            <span className="tabular-nums text-gray-400">${buyIn.toLocaleString()}, {effectiveBB} big blinds</span>
          </label>
        </section>

        <section className="start space-y-3">
          <button onClick={() => { saveName(); navigate('/campaign'); }} className="btn btn-gold h-14 w-full text-lg">
            {career ? 'Continue your campaign' : 'Start a campaign'}
            {career && <span className="font-bold tabular-nums">{money(career.bankroll)}</span>}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => startQuickPlay(9)} disabled={loading} className="btn btn-green h-12 text-[15px]">Play vs AI</button>
            <button onClick={startTraining} disabled={loading} className="btn btn-green h-12 text-[15px]">Training Mode</button>
            <button onClick={createMultiplayer} disabled={loading} className="btn btn-slate h-12 text-[15px]">Host a table</button>
            <button onClick={() => setShowJoin(!showJoin)} aria-expanded={showJoin} className="btn btn-slate h-12 text-[15px]">Join a table</button>
          </div>

          {showJoin && (
            <form className="flex animate-slide-up gap-2" onSubmit={e => { e.preventDefault(); joinMultiplayer(); }}>
              <input type="text" value={joinCode} autoFocus onChange={e => setJoinCode(e.target.value)} placeholder="Table code or link"
                className="field min-w-0 flex-1 px-4 py-2.5" />
              <button className="btn btn-gold px-6">Join</button>
            </form>
          )}

          {shareLink && (
            <div className="animate-slide-up rounded-xl border border-gold/35 bg-black/60 p-4">
              <p className="mb-2 text-sm font-medium text-ivory">Your table is ready. Send this link to friends.</p>
              <div className="flex gap-2">
                <input readOnly value={shareLink} onClick={e => e.target.select()} aria-label="Table link" className="field min-w-0 flex-1 px-3 py-2 text-sm" />
                <button onClick={copyLink} className="btn btn-slate px-4 text-sm">{copied ? 'Copied' : 'Copy'}</button>
              </div>
              <button onClick={goToTable} className="btn btn-gold mt-3 w-full py-2.5">Take your seat</button>
            </div>
          )}

          {failed && <p role="alert" className="text-sm text-red-300">Could not reach the server. Please try again.</p>}
          {loading && <p className="animate-pulse-soft text-sm text-gold">Setting up the table…</p>}

          <nav className="-mx-2 flex flex-wrap gap-x-1">
            <button onClick={() => navigate('/hand-chart')} className={link}><Icon name="chart" size={17} />Hand chart</button>
            <button onClick={() => navigate('/guide')} className={link}><Icon name="book" size={17} />Strategy guide</button>
            <button onClick={() => setShowMobileShare(!showMobileShare)} aria-expanded={showMobileShare} className={link}><Icon name="phone" size={17} />Play on your phone</button>
          </nav>

          {showMobileShare && (
            <div className="flex animate-slide-up items-center gap-4 rounded-xl border border-white/15 bg-black/60 p-4">
              <QRCode value={MOBILE_URL} size={112} />
              <div className="min-w-0 flex-1 space-y-2 text-sm">
                <p className="text-gray-300">Scan the code with your phone, or send yourself the link.</p>
                <button onClick={copyMobileLink} className="btn btn-slate w-full py-2">{mobileCopied ? 'Copied' : 'Copy link'}</button>
                <button onClick={shareMobileLink} className="btn btn-slate w-full py-2">Share</button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
