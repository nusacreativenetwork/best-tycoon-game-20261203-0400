// Pasar Malam Tycoon entry (Node 22, standard library only): the game is
// this directory's game/ folder — plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library and no network
// request) — and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve the game locally with `node serve.ts`, then open
// http://localhost:8080. Outside the grader's container, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; game/ over 993 entries or 48 MiB, or a path under
// game/ over 1000 bytes; game/ counts beside /output's own 1000-entry cap).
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
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: every refusal buildDossier would make, in one list ----

/** Walk `dir` and collect every file and directory path beneath it. */
function walkTree(dir: string): { path: string; bytes: number; isDir: boolean }[] {
  const found: { path: string; bytes: number; isDir: boolean }[] = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const entry of readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const stat = lstatSync(join(dir, path));
      if (stat.isDirectory()) {
        found.push({ path, bytes: 0, isDir: true });
        stack.push(path);
      } else if (stat.isFile()) {
        found.push({ path, bytes: stat.size, isDir: false });
      } else {
        found.push({ path, bytes: -1, isDir: false });
      }
    }
  }
  return found;
}

/**
 * Every refusal buildDossier would make of the copied tree under `caps`,
 * one line each, where buildDossier itself stops at the first: a cap
 * (`dossier cap:`) with the path over it and what was measured, or another
 * rule a file breaks (`dossier:`).
 */
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let gameEntries: { path: string; bytes: number; isDir: boolean }[] = [];
  try {
    gameEntries = walkTree(gameDir);
  } catch {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  }
  const longPaths = gameEntries.filter((e) => Buffer.byteLength(e.path) > GAME_PATH_MAX_BYTES);
  found.push(...longPaths.slice(0, 5).map((e) => `dossier cap: game/${e.path} is a path of ${n(Buffer.byteLength(e.path))} bytes (max ${n(GAME_PATH_MAX_BYTES)})`));
  if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under game/ over ${n(GAME_PATH_MAX_BYTES)} bytes`);
  const badKinds = gameEntries.filter((e) => e.bytes === -1);
  found.push(...badKinds.map((e) => `dossier: game/${e.path} is a symbolic link or special file (game/ holds plain files and directories only)`));
  if (gameEntries.length > caps.game_max_files) found.push(`dossier cap: game/ has ${n(gameEntries.length)} files and directories (max ${n(caps.game_max_files)})`);
  const gameBytes = gameEntries.reduce((sum, e) => sum + Math.max(0, e.bytes), 0);
  if (gameBytes > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${n(gameBytes)} bytes (max ${n(caps.game_max_bytes)})`);
  const index = gameEntries.find((e) => e.path === 'index.html' && !e.isDir);
  if (gameEntries.some((e) => e.path === 'index.html' && e.isDir)) found.push('dossier: game/index.html is a directory, not the page');
  else if (!index) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still
    // name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
