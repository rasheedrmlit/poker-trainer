import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PokerTable from '../components/PokerTable';
import ActionBar from '../components/ActionBar';
import CoachingPanel from '../components/CoachingPanel';
import HandComplete from '../components/HandComplete';
import SidePanel from '../components/SidePanel';
import Sidebar from '../components/Sidebar';
import TopBar from '../components/TopBar';
import TableChat from '../components/TableChat';
import { preloadDeck } from '../components/Card';
import { playDeal, playWin, playLose, playTurn, playSoundForAction } from '../utils/sounds';
import { getCoachSide, setCoachSide } from '../utils/coachSide';
import { checkAchievements } from '../utils/achievements';
import { CampaignFooter, Notices, Standings, useCampaignTable } from '../campaign/table';
import { showChipsAsMoney } from '../utils/cards';
import { vibrateTurn, vibrateWin } from '../utils/vibration';

export default function Table({ socket, playerName }) {
  const { tableId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isTraining = searchParams.get('training') === '1';
  const [showCoaching, setShowCoaching] = useState(true);
  const [coachSide, setSide] = useState(getCoachSide);
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('stats');

  const [winStreak, setWinStreak] = useState(0);
  const [handsPlayed, setHandsPlayed] = useState(0);
  const [handsWon, setHandsWon] = useState(0);
  const [bankrollHistory, setBankrollHistory] = useState([]);
  const startingStackRef = useRef(null);

  const {
    connected, gameState, playerId, coaching, setCoaching, handAnalysis,
    sessionSummary, leakReport, handHistory, lastAction, handComplete, error, missingTable, sendCampaign,
    joinTable, leaveTable, sendAction, getSuggestion, getHandAnalysis,
    getSessionSummary, getLeakReport, getHandHistory, startNextHand, addAI
  } = socket;

  const name = playerName || localStorage.getItem('poker_name') || 'Player';
  const campaign = useCampaignTable({ tableId, gameState, playerId, name, missingTable, sendCampaign });
  const { seat } = campaign;
  showChipsAsMoney(!campaign.tournament); // before anything below formats an amount

  useEffect(() => {
    if (connected && tableId) joinTable(tableId, name, seat);
  }, [connected, tableId, joinTable, name]);

  useEffect(() => leaveTable, [leaveTable]);
  useEffect(preloadDeck, []);

  const isMyTurn = gameState?.currentPlayerId === playerId;
  const myPlayer = gameState?.players?.find(p => p.id === playerId);

  // Record starting stack
  useEffect(() => {
    if (myPlayer && startingStackRef.current === null) {
      startingStackRef.current = myPlayer.stack;
      setBankrollHistory([myPlayer.stack]);
    }
  }, [myPlayer]);

  // Sound + vibrate on my turn
  useEffect(() => {
    if (isMyTurn) {
      setCoaching(null); // feedback on the last decision has had its moment
      playTurn();
      vibrateTurn();
    }
  }, [isMyTurn, setCoaching]);

  // Sound on actions
  useEffect(() => {
    if (lastAction) {
      playSoundForAction(lastAction.type);
    }
  }, [lastAction]);

  // Sound on hand start
  useEffect(() => {
    if (gameState?.state === 'preflop' && gameState?.handNumber) {
      playDeal();
    }
  }, [gameState?.handNumber]);

  // Track wins/losses, bankroll, achievements on hand complete
  useEffect(() => {
    if (!handComplete || !playerId) return;

    const me = handComplete.players?.find(p => p.id === playerId);
    if (!me) return; // sat down mid-hand, so this one was not ours
    setHandsPlayed(p => p + 1);
    const isWinner = handComplete.winners?.some(w => w.playerId === playerId);
    const myWinAmount = handComplete.winners?.find(w => w.playerId === playerId)?.amount || 0;
    const bb = gameState?.config?.bigBlind || 2;

    if (isWinner) {
      playWin();
      vibrateWin();
      setWinStreak(s => s + 1);
      setHandsWon(w => w + 1);
    } else if (!me.folded) {
      // Folding is part of the game, not a loss worth a sad trombone.
      playLose();
      setWinStreak(0);
    }

    // Update bankroll history
    if (myPlayer) {
      setBankrollHistory(prev => [...prev.slice(-100), myPlayer.stack]);
    }

    // Recorded quietly; the menu lists them
    const wasUncontested = !handComplete.showdown && isWinner;
    const wasAllIn = me.allIn;
    const newWinStreak = isWinner ? winStreak + 1 : 0;
    const wasDown50 = startingStackRef.current && myPlayer?.stack >= startingStackRef.current &&
      bankrollHistory.some(v => v < startingStackRef.current * 0.5);

    checkAchievements({
      handsPlayed: handsPlayed + 1,
      handsWon: handsWon + (isWinner ? 1 : 0),
      winStreak: newWinStreak,
      bigBlind: bb,
      potWon: isWinner ? myWinAmount : 0,
      wasAllIn: wasAllIn && isWinner,
      gradeAPlus: false, // checked after analysis
      stackNow: myPlayer?.stack || 0,
      startingStack: startingStackRef.current,
      wasUncontested,
      wasDown50,
    });
  }, [handComplete]);

  // Check A+ grade achievement
  useEffect(() => {
    // Re-reading an old hand from the history does not count.
    if (handComplete && handAnalysis?.overallGrade === 'A+') {
      checkAchievements({ gradeAPlus: true, handsPlayed, handsWon, winStreak, bigBlind: gameState?.config?.bigBlind });
    }
  }, [handAnalysis]);

  const handleAction = useCallback((action) => {
    sendAction(action);
  }, [sendAction]);

  const openSidebar = (tab) => {
    setSidebarTab(tab);
    setShowSidebar(true);
    if (tab === 'history') getHandHistory();
    if (tab === 'stats') getSessionSummary();
    if (tab === 'leaks') getLeakReport();
  };

  if (!connected) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-950">
        <div className="text-center">
          <div className="text-2xl text-gold animate-pulse-soft mb-2">Connecting...</div>
          <div className="text-gray-500 text-sm">Establishing connection to server</div>
        </div>
      </div>
    );
  }

  if (!gameState) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-950">
        <div className="text-xl text-gray-400 animate-pulse-soft">Loading table...</div>
      </div>
    );
  }

  // Out of chips, or out of the tournament: the panel says so even after a reload.
  const campaignFooter = campaign.view && campaign.view.status !== 'playing' ? <CampaignFooter campaign={campaign} /> : null;
  const reviewing = handComplete || campaignFooter;
  const foldedOut = handComplete?.players?.find(p => p.id === playerId)?.folded;
  const autoDeal = isTraining ? null : !campaign.view ? 6 : foldedOut ? 4 : null; // a campaign hand played out waits for you

  return (
    <div className="w-full h-full flex flex-col bg-gray-950 relative overflow-hidden">
      <div className="room">
        <TopBar
          gameState={gameState}
          tableId={tableId}
          isTraining={isTraining}
          onOpenSidebar={openSidebar}
          onAddAI={addAI}
          bankrollHistory={bankrollHistory}
          campaign={campaign.bar}
        />
      </div>

      {/* Error Toast */}
      {error && (
        <div className="absolute top-8 left-4 right-4 bg-red-900/90 text-red-200 px-4 py-2 rounded-lg text-center text-sm z-50 animate-slide-up">
          {error}
        </div>
      )}

      {/* Table, with the coach in its own column beside it */}
      <div className="room flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1" style={{ order: 1 }}>
          <PokerTable
            gameState={gameState}
            playerId={playerId}
            lastAction={lastAction}
            handComplete={handComplete}
            isTraining={isTraining}
            felt={campaign.room?.felt}
            sign={campaign.room?.name}
          />
          {campaign.view && <Notices list={campaign.view.notices} />}
          <TableChat lastAction={lastAction} handComplete={handComplete} playerId={playerId} />
        </div>

        {(showCoaching || reviewing) && (
          <SidePanel
            side={coachSide}
            title={reviewing ? 'Hand review' : 'Coach'}
            onSwapSide={() => setSide(setCoachSide(coachSide === 'left' ? 'right' : 'left'))}
            onClose={reviewing ? null : () => setShowCoaching(false)}
          >
            {handComplete ? (
              <HandComplete
                data={handComplete}
                playerId={playerId}
                onGetAnalysis={() => getHandAnalysis()}
                analysis={handAnalysis?.handNumber === gameState.handNumber ? handAnalysis : null}
                autoDeal={autoDeal}
                footer={campaignFooter}
                onNextHand={startNextHand}
              />
            ) : reviewing ? (
              <div className="p-3 lg:p-4">{campaignFooter}</div>
            ) : (
              <CoachingPanel key={gameState.actionHistory.length} coaching={coaching} />
            )}
          </SidePanel>
        )}
      </div>

      {/* Action Bar */}
      <div className="room"><ActionBar
        gameState={gameState}
        isMyTurn={isMyTurn}
        myPlayer={myPlayer}
        onAction={handleAction}
        onGetSuggestion={() => { setShowCoaching(true); getSuggestion(); }}
        showCoaching={showCoaching}
        onToggleCoaching={() => setShowCoaching(!showCoaching)}
        onSkip={campaign.view ? () => sendCampaign('skip') : null}
      /></div>

      {campaign.showStandings && <Standings campaign={campaign} />}

      {/* Sidebar */}
      {showSidebar && (
        <Sidebar
          tab={sidebarTab}
          onClose={() => setShowSidebar(false)}
          onChangeTab={setSidebarTab}
          sessionSummary={sessionSummary}
          leakReport={leakReport}
          handHistory={handHistory}
          playerId={playerId}
          onGetAnalysis={getHandAnalysis}
          handAnalysis={handAnalysis}
          onRefreshStats={getSessionSummary}
          onRefreshLeaks={getLeakReport}
          onRefreshHistory={getHandHistory}
          bankrollHistory={bankrollHistory}
        />
      )}
    </div>
  );
}
