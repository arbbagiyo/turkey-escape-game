// GOBBLE RUN — entrypoint for the make.fun turkey-run-game-01 bounty.
//
// The playable game lives in this repo as plain static files under game/
// (game/index.html plus its scripts; it opens offline in a desktop browser).
// This program is the handoff: it stages game/ and screenshots/ into the
// output folder and drops a dossier.json next to them, which is the summary
// the judge reads. The dossier is produced by buildDossier from the vendored
// make.fun library (vendor/makefun-game.ts, kept as shipped).
//
// The grader runs this with `node main.ts` from the repo root and collects
// /output. For a local dry run, point MAKEFUN_OUTPUT_DIR somewhere writable:
//   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
// To just play the game locally instead, use `node serve.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Everything is resolved relative to this file, so the working directory the
// program is launched from does not matter.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy one repo folder into the output tree. The destination folder is always
// created; the copy itself is skipped for an optional folder that is absent.
function stageFolder(name: string, required: boolean): void {
  const destination = join(outputDir, name);
  mkdirSync(destination, { recursive: true });
  const source = join(repoRoot, name);
  if (required || existsSync(source)) {
    cpSync(source, destination, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
stageFolder('game', true);
stageFolder('screenshots', false);

// Limits the scorer enforces on the staged output. Only text_max_bytes shapes
// the dossier bytes; the rest mirror the gate's refusals (at most 4
// screenshots of 256 KiB each; game/ capped at 993 entries, 48 MiB in total,
// and 1000 bytes per path).
const scorerCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, scorerCaps));
