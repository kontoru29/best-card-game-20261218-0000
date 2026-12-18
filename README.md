# Lantern Duel — Nine Tides

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/kontoru29/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/kontoru29/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A harbour-duel card game against the Tide Keeper. Commit cards to three
tide lanes — Shallows, Channel and Deep — then watch the Keeper answer
face-up, saying why, before every lane clashes. The higher value deals
the difference as damage (at most 4 from one lane); winning the suit
cycle adds +2. First lantern to 0 life goes out.

## The game

- **Four suits, told by colour and shape**: Moon (indigo crescent),
  Wave (teal droplet), Ember (orange flame), Stone (slate diamond).
  The cycle runs Wave beats Ember, Ember beats Stone, Stone beats
  Moon, Moon beats Wave.
- **Cards 1–9**, costing energy shown as filled pips (1 for 1–3, 2 for
  4–6, 3 for 7–9). Energy refills each round as the tide rises:
  3, 3, 4, 4, 5, 5, 6. The Keeper answers on one less — it moves
  second, with your cards in plain sight.
- **One special per suit**, printed on the card: Anchor (its lane
  cannot lose), Surge (draw 2), Mirror (copies the opposing value),
  Storm (sweeps the opposing card out of its lane, refunds 1 energy;
  with nothing opposite, it stays to clash at 6).
- **A readable opponent**: the Keeper's hand is face-up, it announces a
  favoured suit each round ("Keeper favours Ember this tide — Wave
  counters it"), and every card it plays carries a reasoning tag such
  as "blocks Deep" or "chases Flush". Counterplay is the game.
- **Combos** across all three lanes: Pair (+2 damage), Run (draw 2,
  heal 2), Flush (+4 damage), each with its own banner.
- **Three difficulties** — Calm, Storm, Maelstrom — changing the
  Keeper's life, energy and how carefully it reads the table.
- Deal-in stagger, hover lift, clash flashes with floating damage,
  lantern confetti on victory, a tide flood on defeat, and WebAudio
  harbour sounds. No image or audio assets: every glyph, card and
  backdrop is drawn in code.

## Controls

- **Mouse / touch** — click a card, then click a lane. END TURN hands
  the table to the Keeper.
- **Keys 1–7** select a hand card, **Q / W / E** play it to a lane,
  **Space** ends the turn, **M** mutes, **H** opens help, **R**
  rematches, **Esc** backs out.
- `?seed=` replays a match deterministically; `?shot=cover|duel|win|loss`
  shows the frozen states the screenshots were taken from.

## Run it

The game is plain static files with no build step and no network use.
Serve the `game/` folder with any static server, for example:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To produce the make.fun hand-in bundle (copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the 1280×720 harbour stage and all styling.
- `game/src/config.js` — suits, cycle, lanes, difficulties, combos.
- `game/src/cards.js` — card definitions, specials, deck building.
- `game/src/rules.js` — lane clashes, suit bonus, combo detection.
- `game/src/ai-opponent.js` — the Keeper's intent, planning and tags.
- `game/src/state.js` — match state, seeded RNG, turn flow.
- `game/src/render-cards.js` — card faces, suit glyphs, cost pips.
- `game/src/render-table.js` — table, HUD, title/how-to/end overlays.
- `game/src/animations.js` — banners, floaters, lanterns, flood.
- `game/src/audio.js` — WebAudio cues, mutable.
- `game/src/input.js` — mouse, touch and keyboard.
- `game/src/main.js` — boot, screen manager, screenshot states.
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the
  make.fun kit library, copied unchanged.
