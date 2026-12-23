import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FELT_THEMES, applyFeltTheme, useFelt } from '../utils/feltThemes';
import { art } from '../utils/art';
import { formatChips } from '../utils/cards';
import BankrollGraph from './BankrollGraph';
import Icon from './Icon';
import StreakBadge from './StreakBadge';

const SECTIONS = [
  ['stats', 'Session stats'], ['leaks', 'Leak report'], ['history', 'Hand history'],
  ['achievements', 'Achievements'], ['settings', 'Settings']
];
const OPPONENTS = {
  gto_bot: 'GTO Bot', aggro_pro: 'Aggro Pro', nit_reg: 'Nit Reg', loose_rec: 'Loose Rec', elite_hybrid: 'Elite Hybrid',
  maniac: 'The Maniac', rock: 'The Rock', trappy: 'Trappy Mike', calling_station: 'Calling Carl', lag_shark: 'LAG Shark'
};

export default function TopBar({ gameState, tableId, isTraining, onOpenSidebar, onAddAI, bankrollHistory, winStreak, loseStreak }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const felt = useFelt();
  const { smallBlind, bigBlind, maxPlayers = 10 } = gameState.config || {};
  const full = gameState.players.length >= maxPlayers;

  const copyLink = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/table/${tableId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const iconButton = 'flex items-center gap-1.5 rounded-lg p-1.5 text-gray-300 hover:bg-white/10 hover:text-ivory';

  return (
    <header className="relative z-40 flex h-8 shrink-0 items-center gap-2 px-1.5 lg:h-12 lg:gap-3 lg:px-3" style={{
      background: 'linear-gradient(180deg, #191d28 0%, #0f121a 100%)', boxShadow: '0 1px 0 rgba(226,189,107,0.28)'
    }}>
      <button aria-label="Leave table" onClick={() => navigate('/')} className={iconButton}><Icon name="back" /></button>
      <span className="hidden font-display text-lg font-semibold text-ivory lg:inline">{isTraining ? 'Training table' : 'Poker Trainer'}</span>
      <span className="mr-auto flex items-center gap-2 text-xs tabular-nums text-gray-400 lg:gap-3 lg:text-sm">
        <span>Hand {gameState.handNumber || 0}</span>
        {bigBlind && <span>Blinds {formatChips(smallBlind)}/{formatChips(bigBlind)}</span>}
        <StreakBadge winStreak={winStreak} loseStreak={loseStreak} />
      </span>
      <button onClick={copyLink} className={iconButton}>
        <Icon name="share" size={17} /><span className="text-xs font-medium lg:text-sm">{copied ? 'Link copied' : 'Invite'}</span>
      </button>
      <button aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(!open)} className={iconButton}><Icon name="menu" /></button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-2 top-full z-50 mt-1 w-72 animate-fade-in overflow-y-auto rounded-2xl border border-gold/25 bg-[#161a24] p-2 shadow-2xl"
            style={{ maxHeight: 'calc(100vh - 60px)' }}>
            {bankrollHistory?.length >= 2 && <div className="mb-1"><BankrollGraph history={bankrollHistory} /></div>}
            {SECTIONS.map(([key, label]) => (
              <button key={key} onClick={() => { onOpenSidebar(key); setOpen(false); }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm text-ivory hover:bg-white/10">
                {label}<Icon name="chevron" size={15} className="text-gray-500" />
              </button>
            ))}

            <div className="mt-2 border-t border-white/10 px-3 pb-1 pt-3 text-sm font-semibold text-gray-300">Table felt</div>
            <div className="grid grid-cols-8 gap-1.5 px-3 py-1.5">
              {FELT_THEMES.map(theme => (
                <button key={theme.id} onClick={() => applyFeltTheme(theme.id)} title={theme.name} aria-label={theme.name} aria-pressed={felt === theme.id}
                  className="aspect-square rounded-full"
                  style={{
                    background: `radial-gradient(circle at 40% 30%, ${theme.feltLight}, ${theme.felt} 70%)`,
                    boxShadow: felt === theme.id ? '0 0 0 2px #161a24, 0 0 0 4px #e2bd6b' : 'inset 0 0 0 1px rgba(255,255,255,0.25)'
                  }} />
              ))}
            </div>

            <div className="mt-2 border-t border-white/10 px-3 pb-1 pt-3 text-sm font-semibold text-gray-300">
              {full ? 'The table is full' : 'Add an opponent'}
            </div>
            {!full && (
              <div className="grid grid-cols-2 gap-0.5">
                {Object.entries(OPPONENTS).map(([type, name]) => (
                  <button key={type} onClick={() => { onAddAI(type); setOpen(false); }}
                    className="flex items-center gap-2 rounded-lg p-1.5 text-left text-xs text-ivory hover:bg-white/10">
                    <img src={art(`medal-${type}`)} alt="" width="28" height="28" />{name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}
