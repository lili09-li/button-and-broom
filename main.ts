// Button & Broom: Granite Curling — make.fun hand-in (Node 22, standard
// library only). The game is this directory's game/ folder: plain static
// files a desktop browser loads offline (game/index.html plus its ES
// modules, no library, no network request). This program copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library in vendor/makefun-game.ts (the kit's copy, unchanged).
//
// Serve locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: at most 4 screenshots of 256 KiB each, at most 993
// files/directories and 48 MiB under game/, paths under game/ at most 1000
// bytes, and a dossier text budget of 160 KiB.
const caps: Required<DossierCaps> = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Pre-flight the screenshots before copying anything or building the dossier,
// so a bad hand-in fails here with every offender named at once instead of
// surfacing one at a time from inside buildDossier. The entry needs 3-4
// renders (the first by name is the cover), each at most 256 KiB and really
// a JPEG or PNG — checked by magic bytes, not by the file extension, so a
// renamed text file or a truncated export is caught before it is copied.
// Dotfiles are skipped, matching how buildDossier reads screenshots/.
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function opensWith(head: Uint8Array, magic: number[]): boolean {
  return head.length >= magic.length && magic.every((byte, i) => head[i] === byte);
}

function validateScreenshots(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return [`screenshots/ is missing: an entry hands in 3-4 PNG/JPEG renders, the first by name the cover`];
  }
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  const problems: string[] = [];
  if (names.length < 3 || names.length > caps.screenshots.max) {
    problems.push(
      `screenshots/ holds ${names.length} file(s) (${names.join(', ') || 'none'}), ` +
        `but an entry hands in 3-${caps.screenshots.max} renders`,
    );
  }
  for (const name of names) {
    const path = join(dir, name);
    const { size } = statSync(path);
    if (size > caps.screenshots.max_bytes) {
      problems.push(
        `screenshots/${name} is ${size} bytes, over the ${caps.screenshots.max_bytes}-byte (256 KiB) cap`,
      );
    }
    const head = new Uint8Array(PNG_MAGIC.length);
    const fd = openSync(path, 'r');
    let read: number;
    try {
      read = readSync(fd, head, 0, head.length, 0);
    } finally {
      closeSync(fd);
    }
    const start = head.subarray(0, read);
    if (!opensWith(start, JPEG_MAGIC) && !opensWith(start, PNG_MAGIC)) {
      problems.push(`screenshots/${name} is neither a JPEG nor a PNG (bad magic bytes)`);
    }
  }
  return problems;
}

// One-line size summary of game/ for the success log, so a hand-in that is
// creeping towards the file/byte caps is visible without opening the dossier.
function gameSummary(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = gameSummary(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

const screenshotProblems = validateScreenshots(join(here, 'screenshots'));
if (screenshotProblems.length > 0) {
  for (const problem of screenshotProblems) {
    console.error(`main.ts: screenshot check failed: ${problem}`);
  }
  console.error('Fix screenshots/ (3-4 PNG/JPEG, each at most 256 KiB), then re-run; no dossier.json written.');
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    const game = gameSummary(join(here, 'game'));
    console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
    console.log(`game/: ${game.files} files, ${game.bytes} bytes total`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check screenshots/ (3-4 PNG/JPEG, each at most 256 KiB) and game/ size, then re-run.');
    process.exitCode = 1;
  }
}
