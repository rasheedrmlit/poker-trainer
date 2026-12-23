import Icon from './Icon';

/** Column beside the table for coaching and hand reviews. It never overlaps play. */
export default function SidePanel({ side, title, onSwapSide, onClose, children }) {
  const other = side === 'left' ? 'right' : 'left';
  return (
    <aside
      aria-label={title}
      className="flex h-full w-[250px] shrink-0 flex-col lg:w-[350px]"
      style={{
        background: 'linear-gradient(180deg, #181c27 0%, #10131b 100%)',
        order: side === 'left' ? 0 : 2,
        [side === 'left' ? 'borderRight' : 'borderLeft']: '1px solid rgba(226,189,107,0.28)'
      }}
    >
      <header className="flex h-9 shrink-0 items-center gap-1 pl-3 pr-1 lg:h-14 lg:pl-4 lg:pr-3">
        <h2 className="mr-auto font-display text-base font-semibold text-gold lg:text-xl">{title}</h2>
        <button
          onClick={onSwapSide}
          aria-label={`Move panel to the ${other}`}
          title={`Move to the ${other}`}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-ivory"
        >
          <Icon name={side === 'left' ? 'panelRight' : 'panelLeft'} size={17} />
          {side === 'left' ? 'Right' : 'Left'}
        </button>
        {onClose && (
          <button onClick={onClose} aria-label="Hide coach" title="Hide coach"
            className="rounded-lg p-1 text-gray-300 hover:bg-white/10 hover:text-ivory"><Icon name="close" size={18} /></button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}
