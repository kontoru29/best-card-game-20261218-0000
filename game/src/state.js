// Lantern Duel — Nine Tides: match state and turn flow.
//
// One Game object holds the whole match: deck, discard, both hands,
// both sides of the three lanes, life, energy, round, intent and
// lifetime stats. It is deliberately synchronous and render-free —
// main.js calls a step, then animates the events the step returned.
// All randomness flows from one seeded RNG so ?seed= replays a match
// exactly and screenshot states are deterministic.

import {
  DIFFICULTIES,
  DEFAULT_DIFFICULTY,
  HAND_SIZE,
  HAND_LIMIT,
  KEEPER_ENERGY_PENALTY,
  MAX_ENERGY,
  STARTING_LIFE,
  energyForRound,
} from './config.js';
import { buildDeck, isSpecial } from './cards.js';
import { resolveLane, detectCombos } from './rules.js';
import { chooseIntent } from './ai-opponent.js';

// Small, fast, seedable RNG (mulberry32). Same seed, same shuffle,
// same match — that is what makes the screenshots reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(pile, rng) {
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

export class Game {
  constructor({ seed = 1, difficulty = DEFAULT_DIFFICULTY } = {}) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.difficultyId = difficulty;
    this.difficulty = DIFFICULTIES[difficulty] || DIFFICULTIES[DEFAULT_DIFFICULTY];
    this.phase = 'title'; // title | player | keeper | clash | over
    this.round = 1;
    this.life = { player: STARTING_LIFE, keeper: this.difficulty.keeperLife };
    this.energy = { player: 0, keeper: 0 };
    this.deck = shuffle(buildDeck(), this.rng);
    this.discard = [];
    this.hands = { player: [], keeper: [] };
    this.lanes = { player: [null, null, null], keeper: [null, null, null] };
    this.keeperTags = [null, null, null];
    this.intent = 'wave';
    this.winner = null;
    this.log = [];
    this.stats = {
      damageDealt: 0,
      damageTaken: 0,
      combos: 0,
      bestCombo: 'none yet',
      cardsPlayed: 0,
      rounds: 0,
    };
    this.lastClash = null;
  }

  // Deal the opening hands and open round 1. Called when the player
  // picks a difficulty on the title screen (and by shot states).
  startMatch() {
    this.phase = 'player';
    this.drawCards('player', HAND_SIZE);
    this.drawCards('keeper', HAND_SIZE);
    this.beginRound();
  }

  beginRound() {
    const base = energyForRound(this.round);
    this.energy.player = base;
    // The Keeper moves second with the table face-up, so it answers
    // on one less energy than the tide (see config.js). Simulation
    // showed equal energy makes even Calm a coin flip for a strong
    // player and Storm nearly unwinnable.
    this.energy.keeper = Math.max(
      1,
      base - KEEPER_ENERGY_PENALTY + this.difficulty.keeperEnergyBonus,
    );
    this.intent = chooseIntent(this.hands.keeper);
    this.phase = 'player';
  }

  drawCards(side, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (this.hands[side].length >= HAND_LIMIT) break;
      if (this.deck.length === 0) this.reshuffleDiscard();
      if (this.deck.length === 0) break;
      const card = this.deck.pop();
      this.hands[side].push(card);
      drawn.push(card);
    }
    return drawn;
  }

  reshuffleDiscard() {
    this.deck = shuffle(this.discard, this.rng);
    this.discard = [];
    this.log.unshift('The discard is shuffled back into the deck.');
  }

  canAfford(side, card) {
    return card.cost <= this.energy[side];
  }

  // Play one card from a hand into a lane. Returns an event describing
  // what happened (special triggers included) or a refusal reason.
  // Storm is the odd one: it sweeps the opposing card out of its lane
  // (and itself to the discard) and refunds 1 energy. With nothing
  // opposite it stays in the lane to clash — the player commits first,
  // so a Storm that only ever vanished would be a trap card in hand.
  playCard(side, cardId, lane) {
    if (this.phase !== 'player' && side === 'player') {
      return { ok: false, reason: 'not your turn' };
    }
    const hand = this.hands[side];
    const index = hand.findIndex((card) => card.id === cardId);
    if (index === -1) return { ok: false, reason: 'card not in hand' };
    const card = hand[index];
    if (this.lanes[side][lane]) return { ok: false, reason: 'lane already filled' };
    if (!this.canAfford(side, card)) return { ok: false, reason: 'not enough energy' };

    hand.splice(index, 1);
    this.energy[side] -= card.cost;
    if (side === 'player') this.stats.cardsPlayed += 1;
    const event = { ok: true, side, card, lane, special: card.special, drawn: [] };

    if (isSpecial(card, 'storm')) {
      const foe = side === 'player' ? 'keeper' : 'player';
      const swept = this.lanes[foe][lane];
      // The refund never pushes energy past the tide cap, so the HUD
      // pips always tell the truth.
      this.energy[side] = Math.min(MAX_ENERGY, this.energy[side] + 1);
      event.swept = swept;
      if (swept) {
        this.discard.push(swept);
        this.lanes[foe][lane] = null;
        if (foe === 'keeper') this.keeperTags[lane] = null;
        this.discard.push(card);
      } else {
        this.lanes[side][lane] = card;
        event.stayed = true;
      }
      return event;
    }

    this.lanes[side][lane] = card;
    if (isSpecial(card, 'surge')) {
      event.drawn = this.drawCards(side, 2);
    }
    return event;
  }

  // Apply one planned Keeper move (see ai-opponent.js planKeeperTurn).
  applyKeeperMove(move) {
    const event = this.playCard('keeper', move.card.id, move.lane);
    if (event.ok && !event.swept && this.lanes.keeper[move.lane] === move.card) {
      this.keeperTags[move.lane] = move.tag;
    }
    event.tag = move.tag;
    return event;
  }

  // Resolve all three lanes plus combos, apply damage, and return the
  // full report main.js animates: per-lane results, combo banners and
  // whether the match ended.
  resolveClash() {
    this.phase = 'clash';
    const lanes = [0, 1, 2].map((lane) =>
      resolveLane(this.lanes.player[lane], this.lanes.keeper[lane]),
    );
    const playerCombos = detectCombos(this.lanes.player);
    const keeperCombos = detectCombos(this.lanes.keeper);

    let damageToKeeper = lanes.reduce((sum, r) => sum + r.damageToKeeper, 0);
    let damageToPlayer = lanes.reduce((sum, r) => sum + r.damageToPlayer, 0);
    for (const combo of playerCombos) damageToKeeper += combo.damage;
    for (const combo of keeperCombos) damageToPlayer += combo.damage;

    this.life.keeper -= damageToKeeper;
    this.life.player -= damageToPlayer;
    this.stats.damageDealt += damageToKeeper;
    this.stats.damageTaken += damageToPlayer;
    this.stats.rounds = this.round;
    for (const combo of playerCombos) {
      this.stats.combos += 1;
      if (combo.damage >= 4 || this.stats.bestCombo === 'none yet') {
        this.stats.bestCombo = combo.name;
      }
      if (combo.draw) this.drawCards('player', combo.draw);
      if (combo.heal) {
        this.life.player = Math.min(STARTING_LIFE, this.life.player + combo.heal);
      }
    }
    for (const combo of keeperCombos) {
      if (combo.draw) this.drawCards('keeper', combo.draw);
      if (combo.heal) {
        this.life.keeper = Math.min(
          this.difficulty.keeperLife,
          this.life.keeper + combo.heal,
        );
      }
    }

    const report = {
      lanes,
      playerCombos,
      keeperCombos,
      damageToKeeper,
      damageToPlayer,
      round: this.round,
    };
    this.lastClash = report;

    if (this.life.keeper <= 0 || this.life.player <= 0) {
      this.life.keeper = Math.max(0, this.life.keeper);
      this.life.player = Math.max(0, this.life.player);
      // A double knockout goes to whoever dealt more this round.
      if (this.life.keeper === 0 && this.life.player === 0) {
        this.winner = damageToKeeper >= damageToPlayer ? 'player' : 'keeper';
      } else {
        this.winner = this.life.keeper === 0 ? 'player' : 'keeper';
      }
      this.phase = 'over';
    }
    return report;
  }

  // Sweep the lanes to the discard, refill both hands to five and open
  // the next round with its higher tide of energy.
  nextRound() {
    for (const side of ['player', 'keeper']) {
      for (let lane = 0; lane < 3; lane++) {
        if (this.lanes[side][lane]) this.discard.push(this.lanes[side][lane]);
        this.lanes[side][lane] = null;
      }
    }
    this.keeperTags = [null, null, null];
    this.round += 1;
    this.drawCards('player', HAND_SIZE - this.hands.player.length);
    this.drawCards('keeper', HAND_SIZE - this.hands.keeper.length);
    this.beginRound();
  }

  // A fresh match at the same difficulty, reseeded so rematches differ
  // but stay reproducible from the original seed plus match number.
  rematch(matchNumber) {
    return new Game({
      seed: this.seed + matchNumber * 7919,
      difficulty: this.difficultyId,
    });
  }
}
