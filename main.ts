// Gravity Table entrypoint (Node 22, standard library only), authored for this entry.
// Delivery mechanism: copies game/ and screenshots/ from beside this file into the
// output directory ($MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json
// there with the vendored make.fun library (vendor/makefun-game.ts, copied unchanged
// from the kit as the bounty requires). Print is not delivery: the files under the
// output directory are the entry, and this program asserts they exist before exiting.
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Screenshots: 1-title, 2-play, 3-win, 4-loss (1280x720 JPEG, each under 256 KiB).
// Play locally by opening game/index.html in a desktop browser (static, offline).

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Gate caps from the bounty: 3-4 screenshots, each at most 256 KiB; game/ within
// 993 entries and 48 MiB; dossier.json at most 1.5 MiB. Assert before writing.
const shots = readdirSync(join(out, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n));
if (shots.length < 3 || shots.length > 4)
  throw new Error(`gate: expected 3-4 screenshots, found ${shots.length}`);
for (const name of shots) {
  const size = statSync(join(out, 'screenshots', name)).size;
  if (size > 262144) throw new Error(`gate: screenshot ${name} is ${size} bytes, over 256 KiB`);
}
if (!existsSync(join(out, 'game', 'index.html')))
  throw new Error('gate: game/index.html missing from output');

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

const dossierBytes = statSync(join(out, 'dossier.json')).size;
if (dossierBytes > 1572864)
  throw new Error(`gate: dossier.json is ${dossierBytes} bytes, over 1.5 MiB`);
console.log(`delivered game/, ${shots.length} screenshots, dossier.json (${dossierBytes} bytes) to ${out}`);
