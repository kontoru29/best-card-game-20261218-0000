// Lantern Duel — Nine Tides: shared constants.
//
// One harbour, four suits, three tide lanes. Every balance number the game
// uses lives here so rules.js, ai-opponent.js and the renderers all read
// the same truth: suit colours and shapes, the suit cycle, lane names,
// difficulty settings and the combo table shown in the how-to panel.

export const GAME_TITLE = 'Lantern Duel';
export const GAME_SUBTITLE = 'Nine Tides';

// The four suits. Colour AND shape both carry the suit, never text alone:
// Moon is an indigo crescent, Wave a teal droplet, Ember an orange flame,
// Stone a slate diamond. `ink` is the readable text colour on the card
// face, `deep` the dark end of the card gradient, `glow` the halo colour
// used for playable cards and clash flashes.
export const SUITS = {
  moon: {
    id: 'moon',
    name: 'Moon',
    shape: 'crescent',
    color: '#7c6cf0',
    deep: '#2c2470',
    ink: '#e6e2ff',
    glow: 'rgba(124, 108, 240, 0.85)',
  },
  wave: {
    id: 'wave',
    name: 'Wave',
    shape: 'droplet',
    color: '#19b8c4',
    deep: '#0a4a5e',
    ink: '#d9fbff',
    glow: 'rgba(25, 184, 196, 0.85)',
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    shape: 'flame',
    color: '#ff8a3d',
    deep: '#7a2d08',
    ink: '#ffe9d6',
    glow: 'rgba(255, 138, 61, 0.9)',
  },
  stone: {
    id: 'stone',
    name: 'Stone',
    shape: 'diamond',
    color: '#9fb4c7',
    deep: '#33475c',
    ink: '#eef5fb',
    glow: 'rgba(159, 180, 199, 0.85)',
  },
};

export const SUIT_ORDER = ['wave', 'ember', 'stone', 'moon'];

// The suit cycle, read as "key beats value":
// Wave douses Ember, Ember cracks Stone, Stone eclipses Moon,
// Moon pulls the Wave. Winning the cycle in a lane adds CLASH_BONUS.
export const BEATS = {
  wave: 'ember',
  ember: 'stone',
  stone: 'moon',
  moon: 'wave',
};

export const CLASH_BONUS = 2;

// No single lane may deal more than this, however lopsided the clash.
// The cap keeps one countered 9 from deciding a match in round 1 and
// stretches duels toward the 6-10 rounds the life totals promise.
export const LANE_DAMAGE_CAP = 4;

// The Keeper answers with full information, so it pays for the
// privilege: one less energy than the tide gives the player, who must
// commit first. Without this the second move wins almost every duel.
export const KEEPER_ENERGY_PENALTY = 1;

// The three tide lanes, left to right across the harbour mouth.
export const LANES = [
  { id: 'shallows', name: 'Shallows', hint: 'calm water' },
  { id: 'channel', name: 'Channel', hint: 'the deep cut' },
  { id: 'deep', name: 'Deep', hint: 'keeper’s ground' },
];

export const HAND_SIZE = 5;
export const HAND_LIMIT = 7;
export const STARTING_LIFE = 20;
export const MIN_VALUE = 1;
export const MAX_VALUE = 9;

// Energy refills every round: 3, 3, 4, 4, 5, 5, then capped at 6.
// The tide meter in the HUD shows exactly this climb.
export const BASE_ENERGY = 3;
export const MAX_ENERGY = 6;

export function energyForRound(round) {
  const bonus = Math.floor((round - 1) / 2);
  return Math.min(MAX_ENERGY, BASE_ENERGY + bonus);
}

// A card costs 1 energy for values 1-3, 2 for 4-6, 3 for 7-9.
// The cost is drawn on the card as filled pips, never as a bare digit.
export function costForValue(value) {
  return Math.ceil(value / 3);
}

// Difficulty changes the Keeper's life, its energy and how carefully it
// reads the table. Calm plays almost at random, Storm plays greedily for
// lane damage, Maelstrom also hunts combos and counter-suits.
export const DIFFICULTIES = {
  calm: {
    id: 'calm',
    name: 'Calm',
    keeperLife: 18,
    keeperEnergyBonus: 0,
    lookahead: 0,
    blurb: 'The Keeper dozes. 18 life, careless plays.',
  },
  storm: {
    id: 'storm',
    name: 'Storm',
    keeperLife: 20,
    keeperEnergyBonus: 0,
    lookahead: 1,
    blurb: 'A fair duel. 20 life against 20.',
  },
  maelstrom: {
    id: 'maelstrom',
    name: 'Maelstrom',
    keeperLife: 24,
    keeperEnergyBonus: 0,
    lookahead: 2,
    blurb: 'The Keeper reads you. 24 life, no mercy.',
  },
};

export const DEFAULT_DIFFICULTY = 'storm';

// Combos are scored on the three cards a side has committed to the lanes
// when the clash resolves. The same table drives rules.js and the
// how-to panel, so the promise on screen is the promise in code.
export const COMBOS = [
  {
    id: 'pair',
    name: 'Pair',
    need: 'same value in 2 lanes',
    reward: '+2 damage',
    damage: 2,
    draw: 0,
    heal: 0,
  },
  {
    id: 'run',
    name: 'Run',
    need: '3 values in a row',
    reward: 'draw 2, heal 2',
    damage: 0,
    draw: 2,
    heal: 2,
  },
  {
    id: 'flush',
    name: 'Flush',
    need: '3 cards of one suit',
    reward: '+4 damage',
    damage: 4,
    draw: 0,
    heal: 0,
  },
];

// An unopposed card still strikes, but at half strength rounded up:
// leaving a lane empty hurts, just never as much as losing it outright.
export function unopposedDamage(value) {
  return Math.ceil(value / 2);
}

export const PLAYER_NAME = 'You';
export const KEEPER_NAME = 'Tide Keeper';
