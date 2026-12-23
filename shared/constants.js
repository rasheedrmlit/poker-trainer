const SUITS = ['h', 'd', 'c', 's'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_VALUES = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, 'T': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

const HAND_RANKS = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  THREE_OF_A_KIND: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  FOUR_OF_A_KIND: 7,
  STRAIGHT_FLUSH: 8,
  ROYAL_FLUSH: 9
};

const HAND_RANK_NAMES = {
  0: 'High Card',
  1: 'Pair',
  2: 'Two Pair',
  3: 'Three of a Kind',
  4: 'Straight',
  5: 'Flush',
  6: 'Full House',
  7: 'Four of a Kind',
  8: 'Straight Flush',
  9: 'Royal Flush'
};

// Full ring positions for up to 10 players
const POSITIONS = ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'MP', 'MP+1', 'HJ', 'CO'];
// Labels for the seats between the big blind and the button, in acting order.
const MIDDLE_POSITIONS = {
  2: [],
  3: [],
  4: ['CO'],
  5: ['HJ', 'CO'],
  6: ['UTG', 'MP', 'CO'],
  7: ['UTG', 'UTG+1', 'MP', 'CO'],
  8: ['UTG', 'UTG+1', 'MP', 'HJ', 'CO'],
  9: ['UTG', 'UTG+1', 'UTG+2', 'MP', 'HJ', 'CO'],
  10: ['UTG', 'UTG+1', 'UTG+2', 'MP', 'MP+1', 'HJ', 'CO']
};

const STREETS = ['preflop', 'flop', 'turn', 'river'];

const ACTIONS = {
  FOLD: 'fold',
  CHECK: 'check',
  CALL: 'call',
  BET: 'bet',
  RAISE: 'raise',
  ALL_IN: 'allin'
};

const GAME_STATES = {
  WAITING: 'waiting',
  PREFLOP: 'preflop',
  FLOP: 'flop',
  TURN: 'turn',
  RIVER: 'river',
  SHOWDOWN: 'showdown',
  HAND_COMPLETE: 'hand_complete'
};

const DEFAULT_CONFIG = {
  smallBlind: 1,
  bigBlind: 2,
  startingStack: 200,
  minPlayers: 2,
  maxPlayers: 10,
  timeBank: 30
};

module.exports = {
  SUITS, RANKS, RANK_VALUES, HAND_RANKS, HAND_RANK_NAMES,
  POSITIONS, MIDDLE_POSITIONS, STREETS, ACTIONS, GAME_STATES, DEFAULT_CONFIG
};
