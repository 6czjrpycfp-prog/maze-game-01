// Emberwick Labyrinth — hand-in entry point.
//
// Copies the playable game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output), then asks the vendored make.fun
// library to build the dossier the judge reads and writes dossier.json
// alongside them. The copy is verbatim: what is judged is what is in
// this repository, byte for byte.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  cpSync(join(repoRoot, part), join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Emberwick Labyrinth dossier written: ${dossier.length} bytes`);
