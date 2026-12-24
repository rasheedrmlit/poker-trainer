const PATHS = {
  back: 'M15 5l-7 7 7 7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  chat: 'M4 5h16v11H11l-5 4v-4H4z',
  share: 'M9 14l6-4M9 10l6 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  panelLeft: 'M4 5h16v14H4zM10 5v14',
  panelRight: 'M4 5h16v14H4zM14 5v14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 6l6 6-6 6',
  chart: 'M4 4h16v16H4zM4 12h16M12 4v16',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  phone: 'M7 3h10v18H7zM11 18h2',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5H4.5c0 3 1.2 5 3.8 5M16 5h3.5c0 3-1.2 5-3.8 5M12 13v4M8.5 20h7M10 17h4v3h-4z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  bulb: 'M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.5 14.5c-.7.6-1 1.2-1 2.5h-5c0-1.3-.3-1.9-1-2.5z'
};

export default function Icon({ name, size = 20, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={PATHS[name]} />
    </svg>
  );
}
