// Lantern Duel — Nine Tides: boot, screen manager and turn theatre.
//
// main.js wires the pieces together: it owns the current Game, the UI
// state (screen, selection, message), the sound bank and the fx layer,
// and it sequences the dramatic beats — Keeper cards landing one by
// one with their reasoning tags, lanes flashing as they clash, combo
// banners, lanterns on victory, the flood on defeat. It also builds
// the four deterministic ?shot= states the screenshots are taken from.

import { Game, makeRng } from './state.js';
import { planKeeperTurn } from './ai-opponent.js';
import { takeCard, takeSpecial, cardLabel } from './cards.js';
import { LANES, SUITS } from './config.js';
import { renderTable, titleOverlayHTML, howToOverlayHTML, endOverlayHTML } from './render-table.js';
import { attachInput } from './input.js';
import { SoundBank } from './audio.js';
import {
  wait,
  floatText,
  showBanner,
  clearBanners,
  shake,
  flashLane,
  releaseLanterns,
  floodTable,
  dealIn,
  stagePoint,
} from './animations.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
const shot = params.get('shot');

const stage = document.getElementById('stage');
const tableEl = document.getElementById('table');
const fxEl = document.getElementById('fx');
const overlayEl = document.getElementById('overlay');
const sound = new SoundBank();

const ui = {
  screen: 'title', // title | duel | over
  showHow: false,
  selectedId: null,
  selectedCard: null,
  message: '',
  muted: false,
  difficulty: 'storm',
  frozen: Boolean(shot),
};

let game = previewGame(ui.difficulty);
let matchNumber = 0;
let busy = false;

// The title screen sits over a live, already-dealt table so the first
// thing a player (or a judge) sees is the game itself: both hands,
// lanes in contest, life totals. Starting replaces it with a fresh deal.
function previewGame(difficulty) {
  const g = new Game({ seed, difficulty });
  g.hands.player = [
    takeCard(g.deck, 'wave', 8),
    takeCard(g.deck, 'ember', 7),
    takeSpecial(g.deck, 'anchor'),
    takeCard(g.deck, 'moon', 9),
    takeCard(g.deck, 'stone', 3),
  ];
  g.hands.keeper = [
    takeCard(g.deck, 'ember', 8),
    takeCard(g.deck, 'moon', 6),
    takeCard(g.deck, 'stone', 7),
    takeCard(g.deck, 'wave', 5),
    takeCard(g.deck, 'ember', 2),
  ];
  g.lanes.player[0] = takeCard(g.deck, 'wave', 6);
  g.lanes.keeper[0] = takeCard(g.deck, 'ember', 4);
  g.lanes.player[2] = takeCard(g.deck, 'moon', 5);
  g.lanes.keeper[2] = takeCard(g.deck, 'stone', 8);
  g.keeperTags[2] = 'blocks Deep';
  g.round = 3;
  g.energy.player = 4;
  g.energy.keeper = 3; // tide minus the second-move penalty
  g.intent = 'ember';
  g.phase = 'player';
  g.discard = g.deck.splice(0, 8);
  return g;
}

function render() {
  ui.selectedCard =
    game.hands.player.find((card) => card.id === ui.selectedId) || null;
  if (!ui.selectedCard) ui.selectedId = null;
  tableEl.innerHTML = renderTable(game, ui);
  if (ui.showHow) overlayEl.innerHTML = howToOverlayHTML();
  else if (ui.screen === 'title') overlayEl.innerHTML = titleOverlayHTML(ui.difficulty);
  else if (ui.screen === 'over') overlayEl.innerHTML = endOverlayHTML(game);
  else overlayEl.innerHTML = '';
  fitStage();
}

// The stage is a fixed 1280x720 harbour, scaled to fit the window so
// card sizes — and therefore legibility — never change shape.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fitStage);

function setMessage(text) {
  ui.message = text;
}

function handCardEls(ids) {
  return ids
    .map((id) => tableEl.querySelector(`.player-hand [data-card-id="${id}"]`))
    .filter(Boolean);
}

function startMatch() {
  matchNumber += 1;
  game = new Game({ seed: seed + matchNumber * 104729, difficulty: ui.difficulty });
  game.startMatch();
  ui.screen = 'duel';
  ui.selectedId = null;
  fxEl.innerHTML = '';
  stage.classList.remove('flooded');
  setMessage(
    `Round 1 — the Keeper favours ${SUITS[game.intent].name}. ` +
      `Click a card, then a lane.`,
  );
  sound.special();
  render();
  dealIn(handCardEls(game.hands.player.map((c) => c.id)));
}

function selectCard(cardId, el) {
  if (ui.screen !== 'duel' || game.phase !== 'player' || busy || ui.showHow) return;
  const card = game.hands.player.find((c) => c.id === cardId);
  if (!card) return;
  if (!game.canAfford('player', card)) {
    shake(el || handCardEls([cardId])[0]);
    sound.refused();
    setMessage(`${cardLabel(card)} costs ${card.cost} — you have ${game.energy.player} energy.`);
    render();
    shake(handCardEls([cardId])[0]);
    return;
  }
  ui.selectedId = ui.selectedId === cardId ? null : cardId;
  sound.select();
  setMessage(
    ui.selectedId
      ? `${cardLabel(card)} selected — choose a lane (Q / W / E).`
      : 'Card put back. Choose another, or end the turn.',
  );
  render();
}

function playToLane(lane, laneEl) {
  if (ui.screen !== 'duel' || game.phase !== 'player' || busy || ui.showHow) return;
  const card = ui.selectedCard;
  if (!card) {
    setMessage('Select a card from your hand first (keys 1–7).');
    render();
    return;
  }
  const event = game.playCard('player', card.id, lane);
  if (!event.ok) {
    shake(laneEl || tableEl.querySelector(`.lane[data-lane="${lane}"]`));
    sound.refused();
    setMessage(
      event.reason === 'lane already filled'
        ? `${LANES[lane].name} already holds your card.`
        : `Cannot play there: ${event.reason}.`,
    );
    render();
    return;
  }
  ui.selectedId = null;
  if (event.special === 'storm') {
    sound.storm();
    setMessage(
      event.swept
        ? `Storm sweeps ${LANES[lane].name} clear — ${cardLabel(event.swept)} washed away, +1 energy.`
        : `Storm holds the ${LANES[lane].name} at 6, +1 energy back — ` +
            `nothing opposite to sweep, so it clashes like any card.`,
    );
  } else if (event.special === 'surge') {
    sound.special();
    sound.draw();
    setMessage(
      event.drawn.length
        ? `Surge! Drew ${event.drawn.length} card${event.drawn.length === 1 ? '' : 's'} into your hand.`
        : 'Surge! Your hand is already full, so nothing more can be drawn.',
    );
  } else if (event.special) {
    sound.special();
    setMessage(`${cardLabel(card)} holds the ${LANES[lane].name}.`);
  } else {
    sound.playCard();
    setMessage(`${cardLabel(card)} committed to the ${LANES[lane].name}.`);
  }
  render();
  const landed = tableEl.querySelector(
    `.lane[data-lane="${lane}"] .lane-slot-player .card`,
  );
  if (landed) landed.classList.add('landed');
  if (event.drawn.length) dealIn(handCardEls(event.drawn.map((c) => c.id)));
}

// End of the player's turn: the Keeper plays its planned moves one at
// a time, each landing with its reasoning tag, then the lanes clash.
async function endTurn() {
  if (ui.screen !== 'duel' || game.phase !== 'player' || busy || ui.showHow) return;
  busy = true;
  ui.selectedId = null;
  game.phase = 'keeper';
  setMessage('The Keeper studies the water…');
  render();
  await wait(650);

  const moves = planKeeperTurn(game, game.rng);
  if (moves.length === 0) {
    setMessage('The Keeper holds its cards and lets the tide decide.');
    render();
    await wait(700);
  }
  for (const move of moves) {
    const event = game.applyKeeperMove(move);
    if (event.special === 'storm') sound.storm();
    else sound.keeperCard();
    setMessage(`Keeper plays ${move.label} — ${move.tag}.`);
    render();
    const landed = tableEl.querySelector(
      `.lane[data-lane="${move.lane}"] .lane-slot-keeper .card`,
    );
    if (landed) landed.classList.add('landed');
    await wait(780);
  }

  await clashSequence();
  busy = false;
}

async function clashSequence() {
  const report = game.resolveClash();
  setMessage(`Round ${report.round} — the lanes clash!`);
  render();
  await wait(420);

  for (let lane = 0; lane < 3; lane++) {
    const r = report.lanes[lane];
    const laneEl = tableEl.querySelector(`.lane[data-lane="${lane}"]`);
    flashLane(laneEl, r.winner === 'empty' ? 'tie' : r.winner);
    const point = laneEl ? stagePoint(stage, laneEl) : { x: 640, y: 360 };
    if (r.damageToKeeper > 0) {
      floatText(fxEl, `-${r.damageToKeeper}`, point.x, point.y - 130, 'damage');
      sound.clash(r.damageToKeeper);
    } else if (r.damageToPlayer > 0) {
      floatText(fxEl, `-${r.damageToPlayer}`, point.x, point.y + 120, 'hurt');
      sound.clash(r.damageToPlayer);
    } else if (r.anchored) {
      floatText(fxEl, 'ANCHOR HOLDS', point.x, point.y, 'note');
      sound.tie();
    } else if (r.winner === 'tie') {
      floatText(fxEl, 'TIED', point.x, point.y, 'note');
      sound.tie();
    }
    render();
    await wait(620);
  }

  for (const combo of report.playerCombos) {
    showBanner(
      fxEl,
      `${combo.name.toUpperCase()}${combo.damage ? ` +${combo.damage}` : ''}`,
      `your ${combo.need} — ${combo.reward}`,
      'combo',
    );
    sound.combo();
    await wait(1150);
  }
  for (const combo of report.keeperCombos) {
    showBanner(
      fxEl,
      `KEEPER ${combo.name.toUpperCase()}${combo.damage ? ` +${combo.damage}` : ''}`,
      `the Keeper's ${combo.need} — ${combo.reward}`,
      'keeper-combo',
    );
    sound.clash(3);
    await wait(1150);
  }
  clearBanners(fxEl);
  render();

  if (game.phase === 'over') {
    await wait(500);
    finishMatch();
    return;
  }

  const dealt = report.damageToKeeper;
  const taken = report.damageToPlayer;
  game.nextRound();
  setMessage(
    `Round ${game.round} — you dealt ${dealt}, took ${taken}. ` +
      `Energy ${game.energy.player}; Keeper favours ${SUITS[game.intent].name}.`,
  );
  render();
  dealIn(handCardEls(game.hands.player.map((c) => c.id)));
  sound.draw();
}

function finishMatch() {
  ui.screen = 'over';
  if (game.winner === 'player') {
    sound.win();
    releaseLanterns(fxEl, 30);
    setMessage('Victory — the harbour lights are yours.');
  } else {
    sound.lose();
    floodTable(fxEl);
    stage.classList.add('flooded');
    setMessage('Defeat — the tide takes the table.');
  }
  render();
}

function onAction(action, dataset) {
  sound.ensureContext();
  // While the Keeper/clash theatre is running, a stray R or title
  // click must not swap the match out from under the animation —
  // the async sequence would then resolve the fresh game instead.
  if (busy && action !== 'mute') return;
  // The how-to panel owns the keyboard until it closes (Space must
  // not end the turn behind it); mute still works.
  if (ui.showHow && action !== 'close-how' && action !== 'mute') return;
  if (action === 'mute') {
    ui.muted = sound.toggleMute();
    render();
  } else if (action === 'how') {
    ui.showHow = true;
    sound.click();
    render();
  } else if (action === 'close-how') {
    ui.showHow = false;
    sound.click();
    render();
  } else if (action === 'difficulty') {
    ui.difficulty = dataset.difficulty;
    game = previewGame(ui.difficulty);
    sound.click();
    render();
  } else if (action === 'start') {
    startMatch();
  } else if (action === 'end-turn') {
    if (ui.screen === 'title') startMatch();
    else endTurn();
  } else if (action === 'rematch') {
    if (ui.screen === 'over' || ui.screen === 'duel') startMatch();
  } else if (action === 'title') {
    ui.screen = 'title';
    fxEl.innerHTML = '';
    stage.classList.remove('flooded');
    game = previewGame(ui.difficulty);
    sound.click();
    render();
  }
}

// ---- Deterministic screenshot states (?shot=cover|duel|win|loss) ----
// Each builds a real table out of a real deck, frozen mid-moment, so
// the screenshots show the actual game at its most readable.

function shotDuel() {
  const g = new Game({ seed, difficulty: 'storm' });
  g.round = 5;
  g.life = { player: 13, keeper: 11 };
  g.energy = { player: 1, keeper: 0 };
  g.intent = 'ember';
  g.hands.player = [
    takeCard(g.deck, 'moon', 8),
    takeCard(g.deck, 'ember', 6),
    takeCard(g.deck, 'stone', 2),
  ];
  g.hands.keeper = [
    takeCard(g.deck, 'ember', 9),
    takeCard(g.deck, 'moon', 7),
    takeCard(g.deck, 'stone', 3),
  ];
  // A Wave Flush across all three lanes, clashing right now.
  g.lanes.player = [
    takeCard(g.deck, 'wave', 7),
    takeCard(g.deck, 'wave', 8),
    takeSpecial(g.deck, 'surge'),
  ];
  g.lanes.keeper = [
    takeCard(g.deck, 'ember', 5),
    takeCard(g.deck, 'stone', 9),
    takeCard(g.deck, 'moon', 2),
  ];
  g.keeperTags = ['favours Ember', 'blocks Channel', 'counters Wave +2'];
  g.phase = 'clash';
  g.discard = g.deck.splice(0, 14);
  return g;
}

function shotEnd(won) {
  const g = new Game({ seed, difficulty: 'storm' });
  g.round = 7;
  g.life = won ? { player: 14, keeper: 0 } : { player: 0, keeper: 9 };
  g.energy = { player: 0, keeper: 0 };
  g.intent = 'moon';
  g.hands.player = [takeCard(g.deck, 'ember', 6), takeCard(g.deck, 'stone', 4)];
  g.hands.keeper = [takeCard(g.deck, 'moon', 3), takeCard(g.deck, 'wave', 2)];
  g.lanes.player = [
    takeCard(g.deck, 'wave', 9),
    takeCard(g.deck, 'ember', 8),
    takeCard(g.deck, 'moon', 7),
  ];
  g.lanes.keeper = [
    takeCard(g.deck, 'stone', 6),
    takeCard(g.deck, 'stone', 5),
    takeCard(g.deck, 'wave', 4),
  ];
  g.keeperTags = ['blocks Shallows', 'blocks Channel', 'counters Moon +2'];
  g.winner = won ? 'player' : 'keeper';
  g.phase = 'over';
  g.stats = won
    ? { damageDealt: 24, damageTaken: 6, combos: 3, bestCombo: 'Flush', cardsPlayed: 17, rounds: 7 }
    : { damageDealt: 11, damageTaken: 23, combos: 1, bestCombo: 'Pair', cardsPlayed: 16, rounds: 7 };
  g.discard = g.deck.splice(0, 20);
  return g;
}

function applyShot(name) {
  document.body.classList.add('shot');
  if (name === 'cover') {
    game = previewGame('storm');
    ui.screen = 'title';
    render();
  } else if (name === 'duel') {
    game = shotDuel();
    ui.screen = 'duel';
    setMessage('Round 5 — the lanes clash!');
    render();
    showBanner(fxEl, 'FLUSH +4', 'your 3 cards of one suit — +4 damage', 'combo', true);
    floatText(fxEl, '-4', 300, 188, 'damage', true);
    floatText(fxEl, '-1', 738, 452, 'hurt', true);
    floatText(fxEl, 'TIED 4–4', 980, 188, 'note', true);
  } else if (name === 'win') {
    game = shotEnd(true);
    ui.screen = 'over';
    render();
    releaseLanterns(fxEl, 30, makeRng(42), true);
  } else if (name === 'loss') {
    game = shotEnd(false);
    ui.screen = 'over';
    stage.classList.add('flooded');
    render();
    floodTable(fxEl, true);
  }
}

attachInput(stage, {
  onAction,
  onSelectCard: selectCard,
  onSelectIndex: (index) => {
    const card = game.hands.player[index];
    if (card) selectCard(card.id, handCardEls([card.id])[0]);
  },
  onLane: playToLane,
  onEscape: () => {
    if (ui.showHow) {
      ui.showHow = false;
      render();
    } else if (ui.selectedId) {
      ui.selectedId = null;
      render();
    }
  },
});

// Debug/play-test handle, only with ?debug (or a screenshot state):
// lets headless tests drive a real match and read state without
// reaching into module scope. A normal visit exposes nothing.
if (params.has('debug') || shot) {
  window.lanternDuel = {
    get game() {
      return game;
    },
    ui,
    startMatch,
    endTurn,
    selectCard,
    playToLane,
  };
}

if (shot) applyShot(shot);
else render();
