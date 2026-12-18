// Lantern Duel — Nine Tides: lane clashes, suit cycle and combos.
//
// Pure functions only: given the cards committed to the lanes, work out
// effective values, who takes damage and which combos fired. state.js
// applies the results; ai-opponent.js reuses the same maths to score
// its moves, so the Keeper is judged by the rules it plays under.

import {
  BEATS,
  CLASH_BONUS,
  COMBOS,
  LANE_DAMAGE_CAP,
  unopposedDamage,
} from './config.js';
import { isSpecial } from './cards.js';

// Does suit `a` beat suit `b` in the cycle?
export function suitBeats(a, b) {
  return BEATS[a] === b;
}

// The value a card clashes with. Mirror copies the opposing card's
// printed value; the suit bonus is added separately so the UI can show
// "8 +2" instead of hiding the cycle inside one number.
export function clashValue(card, opposing) {
  if (isSpecial(card, 'mirror') && opposing) return opposing.value;
  return card.value;
}

export function suitBonus(card, opposing) {
  if (!card || !opposing) return 0;
  return suitBeats(card.suit, opposing.suit) ? CLASH_BONUS : 0;
}

export function effectiveValue(card, opposing) {
  if (!card) return 0;
  return clashValue(card, opposing) + suitBonus(card, opposing);
}

// Resolve one lane. Returns both effective values, the winner
// ('player' | 'keeper' | 'tie' | 'empty') and the damage each side
// takes. Anchor turns a loss into a tie for its owner; an unopposed
// card strikes at half strength.
export function resolveLane(playerCard, keeperCard) {
  const result = {
    playerCard,
    keeperCard,
    playerValue: effectiveValue(playerCard, keeperCard),
    keeperValue: effectiveValue(keeperCard, playerCard),
    playerBonus: suitBonus(playerCard, keeperCard),
    keeperBonus: suitBonus(keeperCard, playerCard),
    winner: 'empty',
    damageToPlayer: 0,
    damageToKeeper: 0,
    anchored: false,
  };

  if (!playerCard && !keeperCard) return result;

  if (!keeperCard) {
    result.winner = 'player';
    result.damageToKeeper = unopposedDamage(result.playerValue);
    return result;
  }
  if (!playerCard) {
    result.winner = 'keeper';
    result.damageToPlayer = unopposedDamage(result.keeperValue);
    return result;
  }

  const diff = result.playerValue - result.keeperValue;
  if (diff > 0) {
    if (isSpecial(keeperCard, 'anchor')) {
      result.winner = 'tie';
      result.anchored = true;
    } else {
      result.winner = 'player';
      result.damageToKeeper = Math.min(diff, LANE_DAMAGE_CAP);
    }
  } else if (diff < 0) {
    if (isSpecial(playerCard, 'anchor')) {
      result.winner = 'tie';
      result.anchored = true;
    } else {
      result.winner = 'keeper';
      result.damageToPlayer = Math.min(-diff, LANE_DAMAGE_CAP);
    }
  } else {
    result.winner = 'tie';
  }
  return result;
}

// Which combos a side's three lane cards make. Needs all three lanes
// filled. A hand can make two at once (a Flush that is also a Run);
// Pair never stacks with itself.
export function detectCombos(laneCards) {
  const cards = laneCards.filter(Boolean);
  if (cards.length < 3) return [];
  const found = [];
  const values = cards.map((card) => card.value).sort((a, b) => a - b);

  const isFlush = cards.every((card) => card.suit === cards[0].suit);
  const isRun = values[1] === values[0] + 1 && values[2] === values[1] + 1;
  const isPair =
    values[0] === values[1] || values[1] === values[2];

  if (isFlush) found.push(comboById('flush'));
  if (isRun) found.push(comboById('run'));
  if (isPair && !isRun) found.push(comboById('pair'));
  return found;
}

export function comboById(id) {
  return COMBOS.find((combo) => combo.id === id);
}

// A one-line forecast for a lane while the player is still deciding:
// "8 vs 6 — you deal 2", "empty lane — Keeper strikes for 3".
// The renderer shows this under each lane so no clash is a surprise.
export function laneForecast(playerCard, keeperCard) {
  const r = resolveLane(playerCard, keeperCard);
  if (r.winner === 'empty') return 'empty water';
  if (!keeperCard) return `${r.playerValue} unopposed — Keeper takes ${r.damageToKeeper}`;
  if (!playerCard) return `${r.keeperValue} unopposed — you take ${r.damageToPlayer}`;
  const score = `${r.playerValue} vs ${r.keeperValue}`;
  if (r.anchored) return `${score} — Anchor holds, no damage`;
  if (r.winner === 'tie') return `${score} — tied, no damage`;
  if (r.winner === 'player') return `${score} — Keeper takes ${r.damageToKeeper}`;
  return `${score} — you take ${r.damageToPlayer}`;
}

// Total damage a full set of lane cards would deal/take, combos
// included. The Keeper's planner scores candidate plays with this.
export function scoreLanes(playerLanes, keeperLanes) {
  let damageToPlayer = 0;
  let damageToKeeper = 0;
  for (let lane = 0; lane < 3; lane++) {
    const r = resolveLane(playerLanes[lane], keeperLanes[lane]);
    damageToPlayer += r.damageToPlayer;
    damageToKeeper += r.damageToKeeper;
  }
  for (const combo of detectCombos(playerLanes)) damageToKeeper += combo.damage;
  for (const combo of detectCombos(keeperLanes)) damageToPlayer += combo.damage;
  return { damageToPlayer, damageToKeeper };
}
