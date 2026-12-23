const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { nanoid } = require('nanoid');

const GameEngine = require('./game/GameEngine');
const { AIEngine, AI_PROFILES } = require('./ai/AIEngine');
const CoachingEngine = require('./coaching/CoachingEngine');
const { GAME_STATES, ACTIONS } = require('../shared/constants');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  maxHttpBufferSize: 1e5,
  cors: {
    origin: process.env.NODE_ENV === 'production'
      ? process.env.CLIENT_URL || '*'
      : ['http://localhost:5173', 'http://localhost:3000', 'http://localhost:4173'],
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'client', 'dist')));

  // Serve Tactical Combat game at /tactical-combat
  app.use('/tactical-combat', express.static(path.join(__dirname, '..', 'tactical-combat', 'dist')));
  app.get('/tactical-combat/*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'tactical-combat', 'dist', 'index.html'));
  });
}

// How long a dropped player keeps their seat.
const RECONNECT_GRACE_MS = 60_000;
// Tables nobody has sat at (e.g. an abandoned invite link) are swept after this.
const EMPTY_TABLE_MS = 60 * 60_000;
const MAX_TABLES = 500;

// Pauses that keep the action readable without dragging.
const PACE = { fold: 250, act: 550, street: 900, deal: 900 };

const tables = new Map();
const coaching = new CoachingEngine();

function createTable(id, config, extra = {}) {
  const table = {
    id,
    engine: new GameEngine(id, config),
    aiEngines: new Map(),
    sockets: new Map(), // playerId -> live socket
    tokens: new Map(),  // playerId -> secret needed to reclaim the seat
    timer: null,
    createdAt: Date.now(),
    ...extra
  };
  tables.set(id, table);
  return table;
}

function closeTable(table) {
  clearTimeout(table.timer);
  tables.delete(table.id);
}

setInterval(() => {
  for (const table of tables.values()) {
    const hasHumans = table.engine.getSeatedPlayers().some(p => !p.isAI);
    if (!hasHumans && Date.now() - table.createdAt > EMPTY_TABLE_MS) closeTable(table);
  }
}, 10 * 60_000).unref();

function addAI(table, aiType) {
  const profile = AI_PROFILES[aiType];
  if (!profile) return false;
  const id = `ai_${aiType}_${nanoid(4)}`;
  if (table.engine.addPlayer(id, profile.name, true, aiType) === -1) return false;
  table.aiEngines.set(id, new AIEngine(aiType));
  return true;
}

function shuffledTypes() {
  const types = Object.keys(AI_PROFILES);
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [types[i], types[j]] = [types[j], types[i]];
  }
  return types;
}

// REST API
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', tables: tables.size });
});

app.get('/api/tables', (req, res) => {
  res.json([...tables.values()].map(({ id, engine }) => ({
    id,
    players: engine.getSeatedPlayers().length,
    maxPlayers: engine.config.maxPlayers,
    state: engine.state,
    blinds: `${engine.config.smallBlind}/${engine.config.bigBlind}`
  })));
});

app.get('/api/ai-profiles', (req, res) => {
  res.json(AIEngine.getProfiles());
});

const requireCapacity = (req, res, next) => {
  if (tables.size >= MAX_TABLES) return res.status(503).json({ error: 'Too many open tables, try again later' });
  next();
};

app.post('/api/tables', requireCapacity, (req, res) => {
  const table = createTable(nanoid(8), req.body?.config);
  res.json({ tableId: table.id, url: `/table/${table.id}` });
});

// Quick play against AI opponents, always leaving one seat for the human
app.post('/api/quick-play', requireCapacity, (req, res) => {
  const { aiCount, aiTypes, config } = req.body || {};
  const table = createTable(nanoid(8), config);
  const seats = table.engine.config.maxPlayers - 1;
  const requested = Number.isInteger(aiCount) ? Math.max(1, aiCount) : seats;
  const types = Array.isArray(aiTypes) ? aiTypes.filter(t => Object.hasOwn(AI_PROFILES, t)) : [];
  for (const type of (types.length ? types : shuffledTypes()).slice(0, Math.min(seats, requested))) {
    addAI(table, type);
  }
  res.json({ tableId: table.id, url: `/table/${table.id}` });
});

// Training mode: a full ring of varied opponents
app.post('/api/training', requireCapacity, (req, res) => {
  const table = createTable(`train_${nanoid(8)}`, req.body?.config, { isTraining: true });
  for (const type of shuffledTypes().slice(0, table.engine.config.maxPlayers - 1)) addAI(table, type);
  res.json({ tableId: table.id, url: `/table/${table.id}` });
});

io.on('connection', (socket) => {
  let seat = null; // { table, playerId }
  let previous = null; // the seat this connection last stood up from

  /** Register a handler that only runs while seated and cannot crash the server. */
  const on = (event, handler) => socket.on(event, (payload) => {
    if (!seat || tables.get(seat.table.id) !== seat.table) return;
    try {
      handler(seat.table, seat.playerId, payload || {});
    } catch (err) {
      console.error(`Error handling ${event}:`, err);
      socket.emit('error', { message: 'Something went wrong' });
    }
  });

  const standUp = () => {
    if (!seat) return;
    const { table, playerId } = seat;
    previous = seat;
    seat = null;
    socket.leave(table.id);
    // A newer connection may already have taken this seat over.
    if (table.sockets.get(playerId) !== socket) return;

    table.sockets.delete(playerId);
    const player = table.engine.players.get(playerId);
    if (!player) return;
    player.connected = false;
    broadcastGameState(table);
    setTimeout(() => {
      if (!table.sockets.has(playerId)) dropPlayer(table, playerId);
    }, RECONNECT_GRACE_MS);
  };

  socket.on('join-table', (payload) => {
    const { tableId, playerName, playerId, token } = payload || {};
    if (typeof tableId !== 'string' || !/^[\w-]{1,40}$/.test(tableId)) {
      socket.emit('error', { message: 'Invalid table code' });
      return;
    }
    if (seat?.table.id === tableId && tables.has(tableId)) return;
    standUp();

    let table = tables.get(tableId);
    if (!table) {
      if (tables.size >= MAX_TABLES) {
        socket.emit('error', { message: 'Too many open tables, try again later' });
        return;
      }
      table = createTable(tableId);
    }
    const { engine } = table;

    const ownSeat = previous?.table === table;
    let id = ownSeat ? previous.playerId : playerId;
    const existing = engine.players.get(id);
    const returning = existing && !existing.leaving &&
      (ownSeat || (token && table.tokens.get(id) === token));
    if (returning) {
      existing.connected = true;
    } else {
      id = `player_${nanoid(8)}`;
      const name = String(playerName || 'Player').trim().slice(0, 20) || 'Player';
      if (engine.addPlayer(id, name) === -1) {
        socket.emit('error', { message: 'Table is full' });
        return;
      }
      table.tokens.set(id, nanoid());
    }

    seat = { table, playerId: id };
    table.sockets.set(id, socket);
    socket.join(tableId);
    socket.emit('joined', {
      playerId: id,
      token: table.tokens.get(id),
      tableId,
      gameState: engine.getGameState(id)
    });
    broadcastGameState(table);

    // Sitting down starts a waiting table, and restarts one left between hands.
    const idle = engine.state === GAME_STATES.WAITING ||
      (engine.state === GAME_STATES.HAND_COMPLETE && table.sockets.size === 1);
    if (idle && engine.canStartHand()) schedule(table, startHand, 700);
  });

  on('player-action', (table, playerId, { action }) => {
    const { engine } = table;
    if (engine.getCurrentPlayer()?.id !== playerId) {
      socket.emit('error', { message: 'Not your turn' });
      return;
    }

    // Advice has to be worked out before the action changes the hand.
    const before = engine.getGameState(playerId);
    const advice = coaching.getRealtimeSuggestion(before, playerId);

    const result = engine.processAction(playerId, action);
    if (!result.success) {
      socket.emit('error', { message: result.error });
      return;
    }

    if (advice) {
      const analysis = coaching.analyzeHandAction(action, before, playerId, advice.recommendation);
      socket.emit('coaching-feedback', { recommendation: advice.recommendation, analysis, tip: advice.tip });
    }
    afterAction(table, result);
  });

  on('get-suggestion', (table, playerId) => {
    socket.emit('suggestion', coaching.getRealtimeSuggestion(table.engine.getGameState(playerId), playerId));
  });

  on('get-hand-analysis', (table, playerId, { handNumber }) => {
    const history = table.engine.handHistory;
    const hand = handNumber == null ? history.at(-1) : history.find(h => h.handNumber === handNumber);
    const analysis = coaching.getPostHandAnalysis(hand, playerId);
    if (analysis) socket.emit('hand-analysis', analysis);
  });

  on('get-session-summary', (table, playerId) => {
    socket.emit('session-summary', coaching.getSessionSummary(playerId, table.engine.handHistory));
  });

  on('get-leak-report', (table, playerId) => {
    socket.emit('leak-report', coaching.getLeakReport(playerId));
  });

  on('get-hand-history', (table, playerId) => {
    socket.emit('hand-history', table.engine.getHandHistory(playerId));
  });

  on('start-next-hand', (table) => startHand(table));

  on('add-ai', (table, playerId, { aiType }) => {
    if (!Object.hasOwn(AI_PROFILES, String(aiType)) || !addAI(table, aiType)) {
      socket.emit('error', { message: 'Could not add that opponent' });
      return;
    }
    broadcastGameState(table);
    if (table.engine.state === GAME_STATES.WAITING) schedule(table, startHand, 700);
  });

  socket.on('leave-table', standUp);
  socket.on('disconnect', standUp);
});

/** Run the table's next step after a pause, replacing any step already queued. */
function schedule(table, step, delay) {
  clearTimeout(table.timer);
  table.timer = setTimeout(() => {
    if (tables.get(table.id) !== table) return;
    try {
      step(table);
    } catch (err) {
      console.error(`Table ${table.id} step failed:`, err);
    }
  }, delay);
}

function dropPlayer(table, playerId) {
  if (tables.get(table.id) !== table || !table.engine.players.has(playerId)) return;
  const result = table.engine.removePlayer(playerId);
  table.tokens.delete(playerId);
  coaching.forget(playerId);

  const humansLeft = table.engine.getSeatedPlayers().some(p => !p.isAI && !p.leaving);
  if (!humansLeft) closeTable(table);
  else if (result) afterAction(table, result);
  else broadcastGameState(table);
}

/** Send every connected human the table as they are allowed to see it. */
function broadcastGameState(table) {
  for (const [playerId, socket] of table.sockets) {
    socket.emit('game-state', table.engine.getGameState(playerId));
  }
}

function startHand(table) {
  if (!table.engine.startHand()) return;
  io.to(table.id).emit('hand-started', { handNumber: table.engine.handNumber });
  broadcastGameState(table);
  // The blinds can put everyone all-in, in which case the hand is already over.
  if (table.engine.lastResult) schedule(table, announceResult, PACE.deal);
  else schedule(table, playAI, PACE.deal);
}

/** Tell everyone what happened and queue whatever comes next. */
function afterAction(table, result) {
  broadcastGameState(table);
  if (result.action) io.to(table.id).emit('player-acted', result.action);

  if (result.handComplete) {
    clearTimeout(table.timer);
    announceResult(table);
    return;
  }
  if (result.advanceStreet) io.to(table.id).emit('street-advanced', { street: table.engine.state });
  const pause = result.advanceStreet ? PACE.street
    : result.action?.type === ACTIONS.FOLD ? PACE.fold : PACE.act;
  schedule(table, playAI, pause);
}

/** Let the bot whose turn it is act. Does nothing on a human's turn. */
function playAI(table) {
  const { engine } = table;
  const player = engine.getCurrentPlayer();
  if (!player?.isAI) return;

  let result = null;
  try {
    const decision = table.aiEngines.get(player.id)?.decide(engine.getGameState(player.id), player.id);
    if (decision) result = engine.processAction(player.id, decision);
    if (result && !result.success) console.warn(`${player.name} tried an illegal action: ${result.error}`);
  } catch (err) {
    console.error(`AI error for ${player.name}:`, err);
  }

  // Never let a bot stall the game.
  if (!result?.success) {
    const type = engine.currentBet > player.bet ? ACTIONS.FOLD : ACTIONS.CHECK;
    result = engine.processAction(player.id, { type });
  }
  afterAction(table, result);
}

function announceResult(table) {
  const { engine } = table;
  for (const [playerId, socket] of table.sockets) {
    const hand = engine.getHandHistory(playerId).at(-1);
    const view = engine.getGameState(playerId);
    socket.emit('hand-complete', {
      winners: hand.winners,
      showdown: hand.showdown,
      pot: hand.pot,
      communityCards: hand.communityCards,
      players: view.players.filter(p => p.dealtIn)
    });
  }
}

// Serve client in production (exclude tactical-combat and API routes)
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'client', 'dist', 'index.html'));
  });
}

const PORT = parseInt(process.env.PORT, 10) || 3000;
server.listen(PORT, () => {
  console.log('\n========================================');
  console.log('   POKER TRAINER - Ready to Play!');
  console.log('========================================');
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Table:   http://localhost:${PORT}/table/demo`);
  console.log('========================================\n');
});
