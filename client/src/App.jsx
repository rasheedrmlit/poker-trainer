import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Home from './pages/Home';
import Table from './pages/Table';
import Career from './pages/Career';
import Guide from './pages/Guide';
import HandChart from './pages/HandChart';
import { useSocket } from './hooks/useSocket';
import { applyFeltTheme, getStoredFelt } from './utils/feltThemes';
import { applyTheme, getStoredTheme } from './utils/theme';

export default function App() {
  const socket = useSocket();
  const [playerName, setPlayerName] = useState(() =>
    localStorage.getItem('poker_name') || ''
  );

  // Apply stored felt theme and color theme on mount
  useEffect(() => {
    applyFeltTheme(getStoredFelt());
    applyTheme(getStoredTheme());
  }, []);

  return (
    <div className="w-full h-full bg-gray-950 text-white font-poker">
      <Routes>
        <Route path="/" element={<Home playerName={playerName} setPlayerName={setPlayerName} />} />
        <Route path="/campaign" element={<Career playerName={playerName} />} />
        <Route path="/guide/:lessonId?" element={<Guide />} />
        <Route path="/hand-chart" element={<HandChart />} />
        <Route path="/table/:tableId" element={<Table socket={socket} playerName={playerName} />} />
      </Routes>
    </div>
  );
}
