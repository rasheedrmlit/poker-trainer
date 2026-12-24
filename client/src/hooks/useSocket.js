import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { keepSave } from '../campaign/career';

// Remember the seat for this tab, so a refresh or dropped connection returns to
// it. The token proves the seat is ours; player ids are visible to everyone.
const SEAT_KEY = 'poker_seat';
function savedSeat(tableId) {
  try {
    const seat = JSON.parse(sessionStorage.getItem(SEAT_KEY));
    return seat?.tableId === tableId ? seat : null;
  } catch { return null; }
}

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState(null);
  const [playerId, setPlayerId] = useState(null);
  const [coaching, setCoaching] = useState(null);
  const [handAnalysis, setHandAnalysis] = useState(null);
  const [sessionSummary, setSessionSummary] = useState(null);
  const [leakReport, setLeakReport] = useState(null);
  const [handHistory, setHandHistory] = useState([]);
  const [lastAction, setLastAction] = useState(null);
  const [handComplete, setHandComplete] = useState(null);
  const [error, setError] = useState(null);
  const [missingTable, setMissingTable] = useState(null);
  const actionTimer = useRef(null);
  const errorTimer = useRef(null);

  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('joined', (data) => {
      setPlayerId(data.playerId);
      setGameState(data.gameState);
      sessionStorage.setItem(SEAT_KEY, JSON.stringify({
        tableId: data.tableId, playerId: data.playerId, token: data.token
      }));
    });

    socket.on('game-state', (state) => {
      setGameState(state);
    });

    socket.on('campaign-save', keepSave);
    socket.on('table-gone', ({ tableId }) => setMissingTable({ tableId }));

    socket.on('player-acted', (action) => {
      setLastAction(action);
      clearTimeout(actionTimer.current);
      actionTimer.current = setTimeout(() => setLastAction(null), 2000);
    });

    socket.on('hand-started', () => {
      setHandComplete(null);
      setCoaching(null);
      setHandAnalysis(null);
    });

    socket.on('hand-complete', (data) => {
      setHandComplete(data);
    });

    socket.on('coaching-feedback', (data) => {
      setCoaching(data);
    });

    socket.on('suggestion', (data) => {
      // A new hint replaces feedback on the previous decision.
      if (data) setCoaching({ suggestion: data });
    });

    socket.on('hand-analysis', (data) => {
      setHandAnalysis(data);
    });

    socket.on('session-summary', (data) => {
      setSessionSummary(data);
    });

    socket.on('leak-report', (data) => {
      setLeakReport(data);
    });

    socket.on('hand-history', (data) => {
      setHandHistory(data);
    });

    socket.on('error', (data) => {
      setError(data.message);
      clearTimeout(errorTimer.current);
      errorTimer.current = setTimeout(() => setError(null), 3000);
    });

    return () => {
      clearTimeout(actionTimer.current);
      clearTimeout(errorTimer.current);
      socket.disconnect();
    };
  }, []);

  const joinTable = useCallback((tid, playerName, seat = savedSeat(tid)) => {
    setMissingTable(null);
    socketRef.current?.emit('join-table', {
      tableId: tid, playerName, playerId: seat?.playerId, token: seat?.token
    });
  }, []);

  const leaveTable = useCallback(() => {
    socketRef.current?.emit('leave-table');
    setGameState(null);
    setHandComplete(null);
    setCoaching(null);
    setHandAnalysis(null);
    setSessionSummary(null);
    setLeakReport(null);
    setHandHistory([]);
    setLastAction(null);
  }, []);

  const sendAction = useCallback((action) => {
    if (socketRef.current) {
      socketRef.current.emit('player-action', { action });
    }
  }, []);

  const getSuggestion = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('get-suggestion');
    }
  }, []);

  const getHandAnalysis = useCallback((handNumber) => {
    if (socketRef.current) {
      socketRef.current.emit('get-hand-analysis', { handNumber });
    }
  }, []);

  const getSessionSummary = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('get-session-summary');
    }
  }, []);

  const getLeakReport = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('get-leak-report');
    }
  }, []);

  const getHandHistory = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('get-hand-history');
    }
  }, []);

  const startNextHand = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('start-next-hand');
    }
  }, []);

  /** Campaign tables only: 'cash-out', 'add-chips' or 'skip'. */
  const sendCampaign = useCallback((what, payload) => {
    socketRef.current?.emit(`campaign-${what}`, payload);
  }, []);

  const addAI = useCallback((aiType) => {
    if (socketRef.current) {
      socketRef.current.emit('add-ai', { aiType });
    }
  }, []);

  return {
    connected, gameState, playerId,
    coaching, setCoaching, handAnalysis, sessionSummary, leakReport, handHistory,
    lastAction, handComplete, error, missingTable, sendCampaign,
    joinTable, leaveTable, sendAction, getSuggestion, getHandAnalysis,
    getSessionSummary, getLeakReport, getHandHistory, startNextHand, addAI
  };
}
