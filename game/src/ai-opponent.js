// Lantern Duel — Nine Tides: the Tide Keeper's brain.
//
// The Keeper plays face-up and says why. Each round it declares an
// intent suit ("Keeper favours Ember this tide") and leans toward it,
// which the player can counter with the suit that beats it. Moves are
// planned one at a time against the live table and carry a short
// reasoning tag — "blocks Deep", "counters Wave +2", "chases Flush" —
// shown on the card as it lands, so its choices read as counterable.

import { LANES, SUITS, BEATS } from './config.js';
import { resolveLane, detectCombos, suitBeats } from './rules.js';
import { cardLabel } from './cards.js';

// Pick the intent suit for a round: the suit the Keeper holds most of,
// so the banner is honest. Ties break toward the higher total value.
export function chooseIntent(keeperHand) {
  const tally = new Map();
  for (const card of keeperHand) {
    const entry = tally.get(card.suit) || { count: 0, value: 0 };
    entry.count += 1;
    entry.value += card.value;
    tally.set(card.suit, entry);
  }
  let best = null;
  for (const [suit, entry] of tally) {
    const score = entry.count * 100 + entry.value;
    if (!best || score > best.score) best = { suit, score };
  }
  return best ? best.suit : 'wave';
}

export function intentText(intentSuit) {
  const counter = Object.keys(BEATS).find((suit) => BEATS[suit] === intentSuit);
  return {
    main: `Keeper favours ${SUITS[intentSuit].name} this tide`,
    counter: `${SUITS[counter].name} counters it (+2)`,
    counterSuit: counter,
  };
}

// Score one candidate Keeper play. Positive is good for the Keeper.
// Damage swing dominates; intent, combo progress and cheap cards break
// ties; wasting a huge card on an already-won lane is penalised.
function scoreMove(game, card, lane) {
  const playerCard = game.lanes.player[lane];
  const before = resolveLane(playerCard, null);
  // Storm does not clash at 6 when it sweeps: the lane ends empty and
  // the player's card (and any combo it fed) is simply gone. Score
  // the move the rules will actually make, not the printed value.
  const sweeps = card.special === 'storm' && playerCard;
  const after = sweeps
    ? resolveLane(null, null)
    : resolveLane(playerCard, card);

  let score = 0;
  score += (after.damageToPlayer - before.damageToPlayer) * 3;
  score += (before.damageToKeeper - after.damageToKeeper) * 3;
  if (card.special === 'storm') score += 0.9; // the +1 energy refund
  if (sweeps) {
    const playerBefore = detectCombos(game.lanes.player);
    const cleared = [...game.lanes.player];
    cleared[lane] = null;
    for (const combo of playerBefore) {
      if (!detectCombos(cleared).includes(combo)) score += combo.damage * 2 + 1;
    }
  }
  if (card.special === 'surge') score += 2.2; // two fresh cards

  const difficulty = game.difficulty;
  if (difficulty.lookahead >= 1) {
    if (card.suit === game.intent) score += 1.2;
    if (playerCard && suitBeats(card.suit, playerCard.suit)) score += 1.5;
    // Combo progress: two of a suit or a value already committed.
    const committed = game.lanes.keeper.filter(Boolean);
    if (committed.some((c) => c.suit === card.suit)) score += 1.1;
    if (committed.some((c) => c.value === card.value)) score += 0.8;
    if (!sweeps) {
      const trial = [...game.lanes.keeper];
      trial[lane] = card;
      for (const combo of detectCombos(trial)) score += combo.damage * 1.6 + 1;
    }
  }
  if (difficulty.lookahead >= 2) {
    // Maelstrom holds its biggest card back if the lane is already safe,
    // and prefers denying the player's combo suit.
    if (after.winner === 'keeper' && card.value >= 8) score -= 1.4;
    const playerCommitted = game.lanes.player.filter(Boolean);
    const playerSuits = playerCommitted.map((c) => c.suit);
    if (playerSuits.length === 2 && playerSuits[0] === playerSuits[1]) {
      if (suitBeats(card.suit, playerSuits[0])) score += 1.3;
    }
    if (card.special === 'anchor' && playerCard && playerCard.value >= 7) score += 2;
    if (card.special === 'storm' && playerCard && playerCard.value >= 7) score += 2.4;
  }

  score -= card.cost * 0.35;
  return score;
}

// The reasoning tag printed on the card as the Keeper plays it.
function tagForMove(game, card, lane) {
  const playerCard = game.lanes.player[lane];
  const laneName = LANES[lane].name;
  const sweeps = card.special === 'storm' && playerCard;
  if (!sweeps) {
    const trial = [...game.lanes.keeper];
    trial[lane] = card;
    const combos = detectCombos(trial);
    if (combos.length > 0) return `completes ${combos[0].name}!`;
  }
  const committed = game.lanes.keeper.filter(Boolean);
  if (!sweeps && committed.length === 1 && committed[0].suit === card.suit) {
    return `chases Flush`;
  }
  if (card.special === 'anchor') return `anchors ${laneName}`;
  if (card.special === 'storm' && playerCard) return `storms ${laneName} clear`;
  if (card.special === 'storm') return `storm holds ${laneName}`;
  if (card.special === 'surge') return `surges for cards`;
  if (card.special === 'mirror' && playerCard) return `mirrors your ${playerCard.value}`;
  if (playerCard && suitBeats(card.suit, playerCard.suit)) {
    return `counters ${SUITS[playerCard.suit].name} +2`;
  }
  if (playerCard && card.value >= playerCard.value) return `blocks ${laneName}`;
  if (!playerCard) return `strikes ${laneName} open`;
  if (card.suit === game.intent) return `favours ${SUITS[card.suit].name}`;
  return `contests ${laneName}`;
}

// Plan the Keeper's whole turn against a snapshot, without mutating the
// game. main.js then applies the moves one by one with animation delays
// so the player watches each card land with its tag. The plan respects
// energy and one card per lane; Calm shuffles its choices and sometimes
// stops early, which is exactly the mercy its name promises.
export function planKeeperTurn(game, rng) {
  const moves = [];
  const hand = [...game.hands.keeper];
  const lanes = [...game.lanes.keeper];
  let energy = game.energy.keeper;
  const difficulty = game.difficulty;

  // Work on a shallow copy so scoring sees planned cards as committed.
  // The player's lanes are copied too: a planned Storm sweep clears
  // one in the plan, and that must not touch the real table.
  const view = {
    ...game,
    lanes: { player: [...game.lanes.player], keeper: lanes },
  };

  while (true) {
    const openLanes = [0, 1, 2].filter((lane) => !lanes[lane]);
    if (openLanes.length === 0) break;
    const affordable = hand.filter((card) => card.cost <= energy);
    if (affordable.length === 0) break;

    let best = null;
    for (const card of affordable) {
      for (const lane of openLanes) {
        let score = scoreMove(view, card, lane);
        // Calm is careless, Storm is human, Maelstrom nearly exact:
        // a little noise keeps the answer readable but not robotic,
        // and gives a player who baits the intent suit real openings.
        if (difficulty.lookahead === 0) score += rng() * 14 - 4;
        else if (difficulty.lookahead === 1) score += rng() * 2.6 - 0.7;
        else score += rng() * 0.8;
        if (!best || score > best.score) best = { card, lane, score };
      }
    }
    if (!best) break;
    // Even the Keeper will not throw a card away for nothing, unless
    // it is Calm and feeling whimsical.
    if (best.score <= 0 && difficulty.lookahead > 0) break;

    const tag = tagForMove(view, best.card, best.lane);
    moves.push({ card: best.card, lane: best.lane, tag, label: cardLabel(best.card) });
    hand.splice(hand.indexOf(best.card), 1);
    energy -= best.card.cost;
    if (best.card.special === 'storm' && view.lanes.player[best.lane]) {
      // Swept: both cards leave, the lane stays open for a later
      // planned card, and the refund lands in the plan's energy.
      view.lanes.player[best.lane] = null;
      energy += 1;
    } else {
      lanes[best.lane] = best.card;
      if (best.card.special === 'storm') energy += 1;
    }
    if (difficulty.lookahead === 0 && rng() < 0.25) break;
  }
  return moves;
}
