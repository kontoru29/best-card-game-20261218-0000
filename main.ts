// Lantern Duel — Nine Tides: the hand-in program.
//
// The game itself is the plain static site in game/ (index.html plus ES
// modules, no library, no network, all art drawn in code). This program
// copies game/ and screenshots/ next to the dossier and asks the
// vendored make.fun library to summarise the entry for the judge.
// It runs twice in the grader's sandbox and must write identical
// bytes both times, so nothing here depends on clocks or randomness.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of at
// most 256 KiB, and the game tree's file/byte/path limits. Entries
// over a cap are refused by buildDossier rather than truncated.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Count what was actually copied, so a local run can be eyeballed
// against the caps before the grader ever sees it. Sorted names keep
// the log line identical across runs and filesystems.
const shotNames = existsSync(join(out, 'screenshots'))
  ? readdirSync(join(out, 'screenshots')).sort()
  : [];

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `Lantern Duel handed in: dossier.json is ${dossier.length} bytes, ` +
      `${shotNames.length} screenshot(s): ${shotNames.join(', ') || 'none'}.`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    // The grader keeps a run's output from us, so a local run is where
    // a refusal is read: name the cap that refused the entry, point at
    // the likeliest fix for that cap, and stop without a dossier.
    console.error(`main.ts: entry refused, no dossier written: ${err.message}`);
    const hint = /screenshot/i.test(err.message)
      ? 'Fix: keep 3-4 JPEG/PNG screenshots, each <=256 KiB, long side <=1280.'
      : /game|file|byte|path/i.test(err.message)
        ? 'Fix: game/ must hold <=993 files / 48 MiB with index.html at its root.'
        : 'Fix: check the caps — dossier text <=160 KiB, screenshots <=4 x 256 KiB.';
    console.error(hint);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
