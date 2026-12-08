// Striker's Cup — make.fun entry builder (Node 22, standard library only).
//
// What this does, in three steps:
//   1. Stage the game: copy game/ and screenshots/ from next to this file
//      into the output directory (MAKEFUN_OUTPUT_DIR, or /output by default).
//   2. Summarise the staged entry with the vendored make.fun library and
//      write the result as dossier.json, the file the judge reads.
//   3. Fail loudly (exit 1) if the summary step refuses the entry, so a
//      broken build is never mistaken for a submittable one.
//
// The game itself lives in game/ as plain static files — game/index.html
// plus its ES modules, no libraries and no network requests — so a desktop
// browser can open it straight off disk. The screenshots in screenshots/
// are the entry's cover images, first by name first.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

// Directory holding this file, and where the staged entry goes.
const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the payload: the game folder, then the screenshots if present.
mkdirSync(outputDir, { recursive: true });
cpSync(join(sourceDir, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(sourceDir, 'screenshots'))) {
  cpSync(join(sourceDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each,
// at most 993 files / 48 MiB under game/, and no game path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Build the dossier from the staged output and write it out.
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  console.error('main.ts: buildDossier refused this entry:', err instanceof Error ? err.message : err);
  process.exit(1);
}

console.log(`main.ts: staged game/ and screenshots/ into ${outputDir} and wrote dossier.json`);
