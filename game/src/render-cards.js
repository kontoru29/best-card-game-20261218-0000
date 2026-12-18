// Lantern Duel — Nine Tides: drawing the cards themselves.
//
// Every card face is built here as HTML: cost pips top-left, suit name
// top-right, a big suit glyph (colour + shape), a huge numeral in the
// middle and one line of rule text at the foot — either the special's
// effect or which suit this card beats. All glyphs are inline SVG drawn
// in code; there are no image assets anywhere in the game.

import { SUITS, BEATS } from './config.js';
import { SPECIALS, cardLabel } from './cards.js';

// Suit glyphs on a 48x48 grid. Each shape is unmistakable in silhouette
// alone, which is what keeps suits readable at thumbnail size.
const SUIT_PATHS = {
  // Crescent moon: a fat outer curve and a shallower inner curve.
  moon: 'M35 3 C22 7 13 15 13 24 C13 33 22 41 35 45 C26 39 21.5 32.5 21.5 24 C21.5 15.5 26 9 35 3 Z',
  // Droplet: pointed top, round belly.
  wave: 'M24 3 C24 3 8 22 8 32 a16 13 0 0 0 32 0 C40 22 24 3 24 3 Z',
  // Flame: two nested teardrops leaning right.
  ember:
    'M26 2 C30 12 40 17 40 29 a16 15 0 0 1 -32 0 C8 20 15 15 18 8 C20 13 23 15 25 15 C23 10 24 5 26 2 Z',
  // Cut diamond: faceted kite.
  stone: 'M24 3 L42 19 L24 45 L6 19 Z M6 19 H42 M24 3 L16 19 L24 45 L32 19 L24 3',
};

export function suitIcon(suit, size = 34) {
  const def = SUITS[suit];
  const stroke =
    suit === 'stone'
      ? ` stroke="${def.deep}" stroke-width="1.6"`
      : ' stroke="rgba(255,255,255,0.4)" stroke-width="1.1"';
  return (
    `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 48 48" ` +
    `role="img" aria-label="${def.name}"><path d="${SUIT_PATHS[suit]}" ` +
    `fill="${def.color}" fill-rule="evenodd"${stroke}/></svg>`
  );
}

// Special glyphs, drawn in the card's ink colour inside a badge.
const SPECIAL_PATHS = {
  anchor:
    'M24 5 a4 4 0 1 1 0.01 0 M24 13 V40 M12 22 H36 M8 30 a16 13 0 0 0 32 0 M8 30 l-2 -6 M8 30 l6 -2 M40 30 l2 -6 M40 30 l-6 -2',
  surge: 'M6 18 q6 -8 12 0 t12 0 t12 0 M6 30 q6 -8 12 0 t12 0 t12 0',
  mirror: 'M24 4 L40 24 L24 44 L8 24 Z M24 12 L33 24 L24 36 L15 24 Z',
  storm: 'M27 3 L12 27 H22 L18 45 L36 19 H26 Z',
};

export function specialIcon(specialId, size = 22) {
  return (
    `<svg class="special-icon" width="${size}" height="${size}" viewBox="0 0 48 48" ` +
    `aria-hidden="true"><path d="${SPECIAL_PATHS[specialId]}" fill="none" ` +
    `stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );
}

// Energy cost as filled pips (amber) against empty slots, max 3.
export function costPips(cost) {
  let pips = '';
  for (let i = 0; i < 3; i++) {
    pips += `<span class="pip${i < cost ? ' pip-filled' : ''}"></span>`;
  }
  return `<span class="pips" title="costs ${cost} energy">${pips}</span>`;
}

// One card face. `size` is 'hand' | 'lane' | 'keeper'; `opts` carries
// interaction state (playable, selected, unaffordable) and an optional
// reasoning tag for Keeper cards. The foot line teaches the game:
// specials print their rule, plain cards print the suit they beat.
export function cardHTML(card, size = 'hand', opts = {}) {
  const suit = SUITS[card.suit];
  const special = card.special ? SPECIALS[card.special] : null;
  const classes = [
    'card',
    `size-${size}`,
    `suit-${card.suit}`,
    special ? 'card-special' : '',
    opts.playable ? 'playable' : '',
    opts.selected ? 'selected' : '',
    opts.unaffordable ? 'unaffordable' : '',
    opts.dimmed ? 'dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const foot = special
    ? `<span class="card-special-name">${specialIcon(special.id, size === 'keeper' ? 13 : 16)}${special.name}</span>` +
      // Keeper-size cards print the short rule instead of hiding it:
      // a face-up special the player cannot read is not counterplay.
      `<span class="card-special-text">${size === 'keeper' ? special.short : special.text}</span>`
    : `<span class="card-beats">beats ${SUITS[BEATS[card.suit]].name} +2</span>`;

  const tag = opts.tag ? `<div class="keeper-tag">${opts.tag}</div>` : '';
  const keyHint =
    opts.keyHint !== undefined ? `<span class="key-hint">${opts.keyHint}</span>` : '';

  return (
    `<div class="${classes}" data-card-id="${card.id}" role="button" ` +
    `aria-label="${cardLabel(card)}, costs ${card.cost}" ` +
    `style="--suit:${suit.color};--suit-deep:${suit.deep};--suit-ink:${suit.ink};--suit-glow:${suit.glow}">` +
    `<div class="card-top">${costPips(card.cost)}<span class="card-suit-name">${suit.name}</span>${keyHint}</div>` +
    `<div class="card-icon">${suitIcon(card.suit, size === 'hand' ? 34 : size === 'lane' ? 26 : 20)}</div>` +
    `<div class="card-value">${card.value}</div>` +
    `<div class="card-foot">${foot}</div>` +
    tag +
    `</div>`
  );
}

// The deck back: a lantern over waves, drawn once and reused for the
// deck pile. The count badge is added by render-table.js.
export function cardBackHTML(size = 'lane') {
  return (
    `<div class="card card-back size-${size}" aria-label="face-down deck">` +
    `<svg width="54" height="72" viewBox="0 0 54 72" aria-hidden="true">` +
    `<circle cx="27" cy="26" r="15" fill="#ffb347" opacity="0.95"/>` +
    `<circle cx="27" cy="26" r="9" fill="#fff3d6"/>` +
    `<path d="M4 52 q7 -7 14 0 t14 0 t14 0" fill="none" stroke="#19b8c4" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="M10 62 q7 -7 14 0 t14 0" fill="none" stroke="#7c6cf0" stroke-width="3.4" stroke-linecap="round"/>` +
    `</svg></div>`
  );
}

// An empty lane slot. Player slots light up as drop targets while a
// card is selected; the label says whose water it is.
export function emptySlotHTML(side, laneIndex, opts = {}) {
  const classes = [
    'slot-empty',
    `slot-${side}`,
    opts.target ? 'slot-target' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = opts.target ? 'play here' : side === 'player' ? 'your lane' : 'keeper lane';
  return `<div class="${classes}" data-lane="${laneIndex}"><span>${label}</span></div>`;
}
