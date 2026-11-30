// Ember Clash — the hand-in program (Node 22, standard library only).
//
// What it does: copies this repository's game/ and screenshots/ into the
// output directory and writes output/dossier.json with the vendored make.fun
// library, so the sealed scorer can check the entry and the judge can read
// it. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files under game/ (game/index.html opens
// in desktop Chrome, no build step, no network request). The screenshots in
// screenshots/ are real renders of that game in a browser; the first by name
// is the cover.

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as this competition's gate states them: the text
// budget shapes the dossier's bytes; the rest refuse an entry the scorer
// would refuse anyway (too many files or bytes under game/, a path too long,
// too many screenshots or one too big).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal it meets; list every refusal
  // this entry has, each with the path and the cap it breaks, then exit 1.
  // The grader keeps a run's output from you, so a local run is where you
  // read this before you submit.
  console.error(reportRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---------------------------------------------------------------- helpers ---

/** Format a count or byte size the way the report prints them. */
function pretty(n: number): string {
  return n.toLocaleString('en-US');
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/**
 * Every refusal buildDossier would make of the `outDir` tree under `caps`,
 * one line each. buildDossier itself stops at the first; this walks the
 * whole tree so one run names everything that needs fixing.
 */
function findRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];

  // game/: plain files and directories only, within the file, byte and
  // path caps, with an index.html at its root under 1 MiB.
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const files: { path: string; bytes: number }[] = [];
    const dirs: string[] = [];
    const longPaths: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const shown = rel === '' ? 'game/' : `game/${rel}/`;
      for (const entry of readDir(rel === '' ? gameDir : join(gameDir, rel), shown, found)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          longPaths.push(`dossier cap: game/${path} is a path of ${pretty(Buffer.byteLength(path))} bytes (max ${pretty(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const top = path.split('/')[0]!;
        if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const stat = lstatSync(join(gameDir, path));
        if (stat.isDirectory()) {
          dirs.push(path);
          stack.push(path);
        } else if (stat.isFile()) {
          files.push({ path, bytes: stat.size });
        } else {
          found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      found.push(`dossier cap: ... and ${pretty(longPaths.length - 5)} more paths under game/ over ${pretty(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes`);
    }
    if (entries > (caps.game_max_files ?? Infinity)) {
      const most = [...perTop.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${pretty(count)})`);
      found.push(`dossier cap: game/ has ${pretty(entries)} files and directories (max ${pretty(caps.game_max_files!)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > (caps.game_max_bytes ?? Infinity)) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.path} (${pretty(f.bytes)} bytes)`);
      found.push(`dossier cap: game/'s files come to ${pretty(total)} bytes (max ${pretty(caps.game_max_bytes!)}); the largest: ${largest.join(', ')}`);
    }
    if (dirs.includes('index.html')) {
      found.push('dossier: game/index.html is a directory, not the page');
    } else {
      const index = files.find((f) => f.path === 'index.html');
      if (index === undefined) {
        found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
      } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
        found.push(`dossier cap: game/index.html is ${pretty(index.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
      }
    }
  }

  // screenshots/: plain image files, in name order, within count and size.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) {
      found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${pretty(shots.length)} files (max ${pretty(maxShots)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (statSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${pretty(statSync(path).size)} bytes (max ${pretty(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses the entry. */
function reportRefusals(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = findRefusals(dir, caps);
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
