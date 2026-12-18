// Lantern Duel — Nine Tides: card definitions and deck building.
//
// The deck is 40 cards: every suit carries values 1-9, plus one special
// per suit. Specials are real cards with a value and a cost, not spells
// from a separate pile, so they clash in lanes like anything else and
// their one-line rule is printed on the card face itself.

import { SUIT_ORDER, MIN_VALUE, MAX_VALUE, costForValue } from './config.js';

// One special per suit. `icon` names the glyph render-cards.js draws;
// `text` is the exact line printed on the card; `detail` is the longer
// explanation used in the how-to panel.
export const SPECIALS = {
  anchor: {
    id: 'anchor',
    suit: 'stone',
    name: 'Anchor',
    icon: 'anchor',
    value: 5,
    text: 'Cannot lose',
    short: 'cannot lose',
    detail: 'Anchor: its lane can win or tie, never lose, this round.',
  },
  surge: {
    id: 'surge',
    suit: 'wave',
    name: 'Surge',
    icon: 'surge',
    value: 4,
    text: 'Draw 2 cards',
    short: 'draw 2',
    detail: 'Surge: draw 2 cards the moment you play it.',
  },
  mirror: {
    id: 'mirror',
    suit: 'moon',
    name: 'Mirror',
    icon: 'mirror',
    value: 5,
    text: 'Copies foe',
    short: 'copies foe',
    detail: 'Mirror: clashes with the opposing card’s value instead of 5.',
  },
  storm: {
    id: 'storm',
    suit: 'ember',
    name: 'Storm',
    icon: 'storm',
    value: 6,
    text: 'Sweeps foe, +1',
    short: 'sweeps foe +1',
    detail:
      'Storm: sweeps the opposing card out of its lane and refunds 1 ' +
      'energy; with nothing opposite, the Storm itself stays to clash.',
  },
};

export const SPECIAL_BY_SUIT = Object.fromEntries(
  Object.values(SPECIALS).map((special) => [special.suit, special]),
);

let nextCardId = 1;

// A card instance. `id` is unique for the whole session so the renderer
// can track deal-in animation and selection across re-renders.
export function makeCard(suit, value, specialId = null) {
  const special = specialId ? SPECIALS[specialId] : null;
  return {
    id: nextCardId++,
    suit,
    value,
    cost: costForValue(value),
    special: special ? special.id : null,
    name: special ? special.name : null,
  };
}

export function makeSpecialCard(specialId) {
  const special = SPECIALS[specialId];
  return makeCard(special.suit, special.value, special.id);
}

// A fresh, unshuffled 40-card deck in suit order. state.js shuffles it
// with the seeded RNG; screenshot states pick cards out by suit/value.
export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (let value = MIN_VALUE; value <= MAX_VALUE; value++) {
      deck.push(makeCard(suit, value));
    }
    deck.push(makeSpecialCard(SPECIAL_BY_SUIT[suit].id));
  }
  return deck;
}

// Find and remove one exact card from a pile. Used by the seeded
// screenshot states to deal a known table out of a real deck.
export function takeCard(pile, suit, value) {
  const index = pile.findIndex(
    (card) => card.suit === suit && card.value === value && !card.special,
  );
  if (index === -1) throw new Error(`no ${value} of ${suit} left in pile`);
  return pile.splice(index, 1)[0];
}

export function takeSpecial(pile, specialId) {
  const index = pile.findIndex((card) => card.special === specialId);
  if (index === -1) throw new Error(`no ${specialId} left in pile`);
  return pile.splice(index, 1)[0];
}

// Short label for logs, tags and aria text: "8 Wave", "Anchor (Stone 5)".
export function cardLabel(card) {
  const suitName = card.suit[0].toUpperCase() + card.suit.slice(1);
  if (card.special) return `${card.name} (${suitName} ${card.value})`;
  return `${card.value} ${suitName}`;
}

export function isSpecial(card, specialId) {
  return card !== null && card.special === specialId;
}
