import { useEffect, useState } from 'react';

export default function AchievementToast({ achievement, onDone }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!achievement) return;
    setShow(true);
    const t = setTimeout(() => { setShow(false); setTimeout(onDone, 400); }, 3500);
    return () => clearTimeout(t);
  }, [achievement]);

  if (!achievement) return null;

  // Sits over the action bar, which is idle between hands, so it hides no cards.
  return (
    <div
      role="status"
      className="fixed bottom-1.5 left-1/2 z-[100] pointer-events-none transition-all duration-300 lg:bottom-3"
      style={{ opacity: show ? 1 : 0, transform: `translateX(-50%) translateY(${show ? 0 : 16}px)` }}
    >
      <div className="flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1 lg:py-2"
        style={{
          background: 'linear-gradient(180deg, #262b39, #161a24)',
          border: '1px solid rgba(226,189,107,0.55)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.5)'
        }}
      >
        <span className="text-xl leading-none">{achievement.icon}</span>
        <span className="font-display text-base font-semibold text-gold">{achievement.name}</span>
        <span className="text-xs text-gray-300">{achievement.desc}</span>
      </div>
    </div>
  );
}
