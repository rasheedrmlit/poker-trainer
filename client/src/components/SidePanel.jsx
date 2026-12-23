/** Column beside the table for coaching and hand reviews. It never overlaps play. */
export default function SidePanel({ side, title, onSwapSide, onClose, children }) {
  const other = side === 'left' ? 'right' : 'left';
  return (
    <aside
      aria-label={title}
      className="flex h-full w-[250px] shrink-0 flex-col bg-[#141720] lg:w-[340px]"
      style={{
        order: side === 'left' ? 0 : 2,
        [side === 'left' ? 'borderRight' : 'borderLeft']: '1px solid rgba(255,255,255,0.09)'
      }}
    >
      <header className="flex h-9 shrink-0 items-center gap-1 border-b border-white/10 pl-3 pr-1 lg:h-11 lg:pl-4 lg:pr-2">
        <h2 className="mr-auto text-sm font-bold text-gold">{title}</h2>
        <button
          onClick={onSwapSide}
          aria-label={`Move panel to the ${other}`}
          title={`Move to the ${other}`}
          className="rounded-md px-2 py-1 text-xs font-semibold text-gray-300 hover:bg-white/10"
        >
          {side === 'left' ? 'Right →' : '← Left'}
        </button>
        {onClose && (
          <button onClick={onClose} aria-label="Hide coach" title="Hide coach"
            className="rounded-md px-2 py-0.5 text-lg leading-none text-gray-300 hover:bg-white/10">×</button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}
