// main.ts — Merpati Express entry point (Node 22, standard library only).
//
// The game itself is plain static files under game/: an index.html that
// opens in desktop Chrome and plays offline, its ES modules, and one
// vendored library (three.js, as a minified build under game/vendor/).
// This program hands the entry in: it copies game/ and screenshots/ from
// beside this file into the output directory and writes the dossier the
// judge reads, using the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the directory holding this file.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
// The grader mounts the real output at /output; a local run overrides it.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
}

// The caps below mirror the gate the sealed scorer enforces: at most 4
// screenshots of at most 256 KiB each, at most 993 files and 48 MiB under
// game/, no game path over 1000 bytes, and a dossier text of at most
// 160 KiB. Passing them here means buildDossier refuses an entry the
// scorer would refuse, instead of handing in a broken one.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

// A one-line receipt on stdout so a local run shows what was handed in.
const shotCount = existsSync(join(outputDir, 'screenshots'))
  ? readdirSync(join(outputDir, 'screenshots')).length
  : 0;
console.log(`Merpati Express handed in: game/ + ${shotCount} screenshot(s) + dossier.json (${dossier.length} bytes) -> ${outputDir}`);
