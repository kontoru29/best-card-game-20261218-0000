// Lantern Duel — Nine Tides: rendering the harbour table.
//
// renderTable builds the whole play surface as HTML from the Game
// state: HUD with both life totals and the Keeper's intent banner,
// the Keeper's face-up hand, the three tide lanes with live clash
// forecasts, the player's hand, energy pips, deck and discard piles.
// Title, how-to and end screens are separate overlay builders so the
// live table stays visible behind them — the cover shot is the game.

import {
  SUITS,
  SUIT_ORDER,
  LANES,
  DIFFICULTIES,
  COMBOS,
  MAX_ENERGY,
  energyForRound,
} from './config.js';
import { SPECIALS } from './cards.js';
import { resolveLane, laneForecast } from './rules.js';
import { intentText } from './ai-opponent.js';
import { cardHTML, cardBackHTML, emptySlotHTML, suitIcon, specialIcon } from './render-cards.js';

const LANE_KEYS = ['Q', 'W', 'E'];

// The painted backdrop: night sky, moon, a string of harbour lanterns,
// lighthouse and rooftops in silhouette, moonlit water. Pure SVG/CSS.
export function harbourBackdropHTML() {
  let lanterns = '';
  const colours = ['#ffb347', '#ff8a5c', '#ffd97a', '#ff7a9e', '#9be7c4'];
  for (let i = 0; i < 15; i++) {
    const x = 30 + i * 86;
    const y = 14 + Math.sin(i * 0.9) * 7 + (i % 2) * 5;
    lanterns +=
      `<line x1="${x}" y1="0" x2="${x}" y2="${y}" stroke="rgba(255,220,170,0.35)" stroke-width="1.4"/>` +
      `<ellipse cx="${x}" cy="${y + 9}" rx="7.5" ry="9.5" fill="${colours[i % colours.length]}" opacity="0.92"/>` +
      `<ellipse cx="${x}" cy="${y + 9}" rx="3.4" ry="5" fill="#fff6dd"/>`;
  }
  return (
    `<div class="harbour-bg" aria-hidden="true">` +
    `<svg class="harbour-svg" viewBox="0 0 1280 720" preserveAspectRatio="none">` +
    `<circle cx="1178" cy="74" r="34" fill="#f4ecd8"/>` +
    `<circle cx="1162" cy="64" r="30" fill="#131c3a"/>` +
    lanterns +
    `<path d="M0 470 L90 430 L150 452 L210 418 L300 448 L380 428 L470 455 L560 432 L650 452 L740 426 L830 450 L920 430 L1010 454 L1100 428 L1190 450 L1280 432 L1280 720 L0 720 Z" fill="rgba(9,14,34,0.55)"/>` +
    `<path d="M60 452 L78 372 L96 452 Z" fill="rgba(9,14,34,0.8)"/>` +
    `<rect x="70" y="356" width="16" height="18" fill="#ffd97a" opacity="0.9"/>` +
    `<path d="M86 362 L300 318 L300 398 Z" fill="rgba(255,217,122,0.10)"/>` +
    `</svg>` +
    `<div class="water-shimmer"></div>` +
    `</div>`
  );
}

function lifeBoxHTML(side, life, label) {
  const danger = life <= 6 ? ' life-danger' : '';
  return (
    `<div class="life-box life-${side}${danger}" data-life="${side}">` +
    `<span class="life-heart">♥</span><span class="life-number">${life}</span>` +
    `<span class="life-label">${label}</span></div>`
  );
}

function energyPipsHTML(current, roundMax) {
  let pips = '';
  for (let i = 0; i < MAX_ENERGY; i++) {
    const state = i < current ? 'on' : i < roundMax ? 'spent' : 'locked';
    pips += `<span class="energy-pip energy-${state}"></span>`;
  }
  return `<div class="energy-row"><span class="energy-label">ENERGY</span>${pips}<span class="energy-count">${current}</span></div>`;
}

function tideMeterHTML(round) {
  const now = energyForRound(round);
  let ticks = '';
  for (let e = 3; e <= MAX_ENERGY; e++) {
    ticks += `<span class="tide-tick${e <= now ? ' tide-on' : ''}">${e}</span>`;
  }
  return (
    `<div class="round-box"><span class="round-label">ROUND ${round}</span>` +
    `<span class="tide-label">tide energy</span><span class="tide-meter">${ticks}</span></div>`
  );
}

function intentBannerHTML(game) {
  const intent = intentText(game.intent);
  return (
    `<div class="intent-banner">` +
    suitIcon(game.intent, 30) +
    `<span class="intent-main">${intent.main}</span>` +
    `<span class="intent-counter">${suitIcon(intent.counterSuit, 20)} ${intent.counter}</span>` +
    `</div>`
  );
}

function pilesHTML(game) {
  const topDiscard = game.discard[game.discard.length - 1];
  const discard = topDiscard
    ? cardHTML(topDiscard, 'keeper', { dimmed: true })
    : `<div class="card size-keeper discard-empty">empty</div>`;
  return (
    `<div class="piles">` +
    `<div class="pile"><div class="pile-card">${cardBackHTML('keeper')}</div>` +
    `<span class="pile-label">DECK ${game.deck.length}</span></div>` +
    `<div class="pile"><div class="pile-card">${discard}</div>` +
    `<span class="pile-label">DISCARD ${game.discard.length}</span></div>` +
    `</div>`
  );
}

function laneHTML(game, laneIndex, ui) {
  const lane = LANES[laneIndex];
  const playerCard = game.lanes.player[laneIndex];
  const keeperCard = game.lanes.keeper[laneIndex];
  const clash = resolveLane(playerCard, keeperCard);
  const selected = ui.selectedCard;
  const isTarget =
    ui.screen === 'duel' &&
    game.phase === 'player' &&
    selected &&
    !playerCard &&
    game.canAfford('player', selected);

  const keeperSlot = keeperCard
    ? cardHTML(keeperCard, 'lane', { tag: game.keeperTags[laneIndex] })
    : emptySlotHTML('keeper', laneIndex);
  const playerSlot = playerCard
    ? cardHTML(playerCard, 'lane')
    : emptySlotHTML('player', laneIndex, { target: Boolean(isTarget) });

  const vs =
    playerCard || keeperCard
      ? `<span class="lane-score score-player">${playerCard ? clash.playerValue : '–'}</span>` +
        `<span class="lane-swords">⚔</span>` +
        `<span class="lane-score score-keeper">${keeperCard ? clash.keeperValue : '–'}</span>`
      : `<span class="lane-score score-none">– ⚔ –</span>`;

  return (
    `<div class="lane${isTarget ? ' lane-target' : ''}" data-lane="${laneIndex}">` +
    `<div class="lane-slot lane-slot-keeper">${keeperSlot}</div>` +
    `<div class="lane-strip"><span class="lane-name">${lane.name.toUpperCase()}</span>` +
    `<span class="lane-vs">${vs}</span><span class="lane-key">${LANE_KEYS[laneIndex]}</span></div>` +
    `<div class="lane-slot lane-slot-player">${playerSlot}</div>` +
    `<div class="lane-forecast">${laneForecast(playerCard, keeperCard)}</div>` +
    `</div>`
  );
}

// The full table. `ui` carries screen, selection, message and mute so
// the renderer stays a pure function of (game, ui).
export function renderTable(game, ui) {
  const keeperHand = game.hands.keeper
    .map((card) => cardHTML(card, 'keeper'))
    .join('');
  const playerHand = game.hands.player
    .map((card, i) =>
      cardHTML(card, 'hand', {
        playable:
          ui.screen === 'duel' && game.phase === 'player' && game.canAfford('player', card),
        selected: ui.selectedId === card.id,
        unaffordable:
          ui.screen === 'duel' && game.phase === 'player' && !game.canAfford('player', card),
        keyHint: i + 1,
      }),
    )
    .join('');
  const lanes = [0, 1, 2].map((lane) => laneHTML(game, lane, ui)).join('');
  const endTurnDisabled = !(ui.screen === 'duel' && game.phase === 'player');

  return (
    harbourBackdropHTML() +
    `<header class="hud-top">` +
    lifeBoxHTML('keeper', game.life.keeper, 'TIDE KEEPER') +
    intentBannerHTML(game) +
    tideMeterHTML(game.round) +
    `<div class="hud-buttons">` +
    `<button class="icon-btn" data-action="how" title="How to play (H)">?</button>` +
    `<button class="icon-btn" data-action="mute" title="Sound on/off (M)">${ui.muted ? '✕♪' : '♪'}</button>` +
    `</div></header>` +
    `<section class="keeper-row">` +
    `<div class="row-label row-label-keeper">KEEPER’S HAND<br/><span>face up — plan around it</span></div>` +
    `<div class="keeper-hand">${keeperHand || '<div class="hand-empty">no cards</div>'}</div>` +
    pilesHTML(game) +
    `</section>` +
    `<section class="lanes">${lanes}</section>` +
    `<section class="player-row">` +
    `<div class="player-hud">${lifeBoxHTML('player', game.life.player, 'YOU')}` +
    energyPipsHTML(game.energy.player, energyForRound(game.round)) +
    `<div class="message" role="status">${ui.message || ''}</div></div>` +
    `<div class="player-hand">${playerHand || '<div class="hand-empty">no cards</div>'}</div>` +
    `<div class="actions">` +
    `<button class="end-turn" data-action="end-turn" ${endTurnDisabled ? 'disabled' : ''}>` +
    `END TURN<span class="end-turn-sub">Keeper plays, then lanes clash</span></button>` +
    `<div class="controls-hint">1–7 select · Q W E lane<br/>Space end · M mute · H help</div>` +
    `</div></section>`
  );
}

// The suit cycle as a row of glyphs with arrows: Wave > Ember > Stone
// > Moon > Wave. Shown on the title and in the how-to panel.
export function suitCycleHTML(size = 30) {
  const parts = SUIT_ORDER.map(
    (suit) =>
      `<span class="cycle-suit">${suitIcon(suit, size)}<span>${SUITS[suit].name}</span></span>`,
  );
  return (
    `<div class="suit-cycle">${parts.join('<span class="cycle-arrow">beats ›</span>')}` +
    `<span class="cycle-arrow">beats ›</span>` +
    `<span class="cycle-suit">${suitIcon(SUIT_ORDER[0], size)}<span>${SUITS[SUIT_ORDER[0]].name}</span></span></div>`
  );
}

export function titleOverlayHTML(selectedDifficulty) {
  const buttons = Object.values(DIFFICULTIES)
    .map(
      (d) =>
        `<button class="difficulty-btn${d.id === selectedDifficulty ? ' difficulty-on' : ''}" ` +
        `data-action="difficulty" data-difficulty="${d.id}">` +
        `<span class="difficulty-name">${d.name}</span>` +
        `<span class="difficulty-blurb">${d.blurb}</span></button>`,
    )
    .join('');
  return (
    `<div class="overlay"><div class="panel title-panel">` +
    `<div class="title-kicker">A HARBOUR DUEL IN CARDS</div>` +
    `<h1 class="game-title">Lantern Duel</h1>` +
    `<div class="game-subtitle">— Nine Tides —</div>` +
    `<p class="title-tagline">Commit cards to three tide lanes. Out-read the ` +
    `Keeper’s face-up hand, ride the suit cycle, and dim his lantern first.</p>` +
    suitCycleHTML(20) +
    `<div class="difficulty-row">${buttons}</div>` +
    `<button class="big-btn" data-action="start">LIGHT THE LANTERNS — PLAY</button>` +
    `<button class="link-btn" data-action="how">How to play</button>` +
    `</div></div>`
  );
}

export function howToOverlayHTML() {
  const specials = Object.values(SPECIALS)
    .map(
      (s) =>
        `<li><span class="how-special-icon" style="color:${SUITS[s.suit].color}">` +
        `${specialIcon(s.id, 24)}</span><span><strong>${s.name}</strong> ` +
        `(${SUITS[s.suit].name} ${s.value}) — ${s.detail.split(': ')[1]}</span></li>`,
    )
    .join('');
  const combos = COMBOS.map(
    (c) => `<li><strong>${c.name}</strong> — ${c.need}: <em>${c.reward}</em></li>`,
  ).join('');
  return (
    `<div class="overlay"><div class="panel how-panel">` +
    `<h2 class="panel-title">How to play</h2>` +
    `<p>Each round your energy refills (the tide rises: 3, 3, 4, 4, 5, 5, 6). ` +
    `Play cards into the three lanes — one per lane, paying the pips on the card. ` +
    `Then the Tide Keeper answers face-up, saying why, on one less energy ` +
    `than you (he moves second, with your cards in plain sight), and every ` +
    `lane clashes: the higher value deals the difference as damage, at most ` +
    `4 from one lane. An empty lane still takes half damage. ` +
    `First lantern to 0 life goes out.</p>` +
    suitCycleHTML(26) +
    `<p class="how-note">Winning the suit cycle adds <strong>+2</strong> in that lane. ` +
    `The Keeper announces a favoured suit each round — counter it.</p>` +
    `<div class="how-columns"><div><h3>Special cards</h3><ul class="how-list">${specials}</ul></div>` +
    `<div><h3>Combos (all 3 lanes)</h3><ul class="how-list">${combos}</ul>` +
    `<h3>Controls</h3><p class="how-controls">Click a card, click a lane.<br/>` +
    `Keys 1–7 select, Q/W/E play to a lane,<br/>Space ends the turn, M mutes, R rematches.</p></div></div>` +
    `<button class="big-btn" data-action="close-how">BACK TO THE TABLE</button>` +
    `</div></div>`
  );
}

export function endOverlayHTML(game) {
  const won = game.winner === 'player';
  const s = game.stats;
  const stat = (label, value) =>
    `<div class="stat"><span class="stat-value">${value}</span><span class="stat-label">${label}</span></div>`;
  return (
    `<div class="overlay"><div class="panel end-panel ${won ? 'end-win' : 'end-loss'}">` +
    `<div class="end-kicker">${won ? 'THE KEEPER’S LANTERN GUTTERS OUT' : 'THE TIDE TAKES YOUR LANTERN'}</div>` +
    `<h2 class="end-title">${won ? 'VICTORY' : 'DEFEAT'}</h2>` +
    `<p class="end-line">${won
      ? 'Dawn over the harbour. The nine tides are yours tonight.'
      : 'The water closes over the table. Light it again and read him better.'}</p>` +
    `<div class="end-lives">${lifeBoxHTML('player', game.life.player, 'YOU')}` +
    `<span class="end-vs">vs</span>${lifeBoxHTML('keeper', game.life.keeper, 'KEEPER')}</div>` +
    `<div class="stats-grid">` +
    stat('damage dealt', s.damageDealt) +
    stat('damage taken', s.damageTaken) +
    stat('best combo', s.bestCombo) +
    stat('combos landed', s.combos) +
    stat('rounds', s.rounds || game.round) +
    stat('cards played', s.cardsPlayed) +
    `</div>` +
    `<button class="big-btn" data-action="rematch">${won ? 'REMATCH (R)' : 'TRY AGAIN (R)'}</button>` +
    `<button class="link-btn" data-action="title">Change difficulty</button>` +
    `</div></div>`
  );
}
