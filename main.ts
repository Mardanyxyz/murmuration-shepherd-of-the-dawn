// MURMURATION — Shepherd of the Dawn, hand-in program (Node 22, stdlib only).
//
// The game itself is the static site under game/: a weight-shift microlight
// leading a crane flock through dawn thermals over a river delta, plain
// canvas and ES modules, no library and no network request. This program
// copies game/ and screenshots/ beside it into /output and writes
// /output/dossier.json with the vendored make.fun library, so the judge
// reads exactly the files a browser would play. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts` and open the printed address.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError } from './vendor/makefun-game.ts';
import { GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The sealed gate's caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse locally what the scorer would refuse (screenshot count/size,
// game file count/size, path length), so a local run is where a refusal is
// read, never the grader.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game kit ----

/** Every refusal buildDossier would make of `dir` under `caps`, one line each. */
function refusalReport(dir: string, root: string, caps: DossierCaps, first: DossierError): string {
  const lines: string[] = [];
  const shots = join(dir, 'screenshots');
  const names = existsSync(shots) ? readdirSync(shots).sort() : [];
  const images = names.filter((n) => /\.(png|jpe?g)$/i.test(n));
  if (images.length > Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES)) {
    lines.push(`dossier cap: screenshots holds ${images.length} images, over the cap of ${Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES)}`);
  }
  for (const name of images) {
    const size = lstatSync(join(shots, name)).size;
    if (size > caps.screenshots.max_bytes) lines.push(`dossier cap: screenshots/${name} is ${size} bytes, over the cap of ${caps.screenshots.max_bytes}`);
  }
  let files = 0, bytes = 0;
  const walk = (rel: string): void => {
    for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      files += 1;
      if (Buffer.byteLength(child) > Math.min(caps.game_path_max_bytes, GAME_PATH_MAX_BYTES)) {
        lines.push(`dossier cap: ${root}/${child} path is ${Buffer.byteLength(child)} bytes, over the cap`);
      }
      if (entry.isDirectory()) walk(child);
      else bytes += lstatSync(join(dir, child)).size;
    }
  };
  if (existsSync(join(dir, root))) walk(root);
  if (files > caps.game_max_files) lines.push(`dossier cap: ${root}/ holds ${files} files and directories, over the cap of ${caps.game_max_files}`);
  if (bytes > caps.game_max_bytes) lines.push(`dossier cap: ${root}/ is ${bytes} bytes, over the cap of ${caps.game_max_bytes}`);
  const index = join(dir, root, 'index.html');
  if (existsSync(index) && lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
    lines.push(`dossier cap: ${root}/index.html is ${lstatSync(index).size} bytes, over the cap of ${INDEX_HTML_MAX_BYTES}`);
  }
  // A dossier that would exceed its own cap is refused by size, not content.
  const fd = existsSync(join(dir, 'dossier.json')) ? openSync(join(dir, 'dossier.json'), 'r') : -1;
  if (fd >= 0) { const buf = Buffer.alloc(8); readSync(fd, buf, 0, 8, 0); closeSync(fd); }
  if (!lines.length) lines.push(`dossier: ${first.message} (cap ${DOSSIER_MAX_BYTES} bytes)`);
  return lines.join('\n');
}
