// Tidepool Turbo GP, hand in step.
//
// This little program has one job: gather the finished kart game and its
// screenshots into the output folder, then ask the vendored make.fun library
// to describe that bundle as dossier.json. It creates nothing new, fetches
// nothing, and stamps no times anywhere, so running it twice over the same
// sources produces exactly the same bytes both times.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The name on the title screen, kept here so logs say what was bundled. */
const GAME_TITLE = 'Tidepool Turbo GP';

/** The two folders that make up the entry, sitting beside this file. */
const BUNDLED_FOLDERS = ['game', 'screenshots'] as const;

/**
 * Size limits handed to the dossier builder. They mirror the bounty gate:
 * a bounded text section, at most four screenshots of a quarter megabyte
 * each, and a game tree that stays well inside the output entry budget.
 */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

/** Where this file lives; the game and screenshots are its neighbours. */
const sourceRoot = dirname(fileURLToPath(import.meta.url));

/**
 * Pick the destination. The grader leaves MAKEFUN_OUTPUT_DIR unset and
 * expects /output, while a local check points the variable at a scratch
 * folder such as out, resolved from wherever the command was run.
 */
function chooseOutputRoot(): string {
  const requested = process.env.MAKEFUN_OUTPUT_DIR;
  return requested === undefined || requested === '' ? '/output' : resolve(requested);
}

/**
 * Refuse destinations that would eat the sources. Clearing the previous
 * bundle below is only safe once we know the output is neither the repo
 * itself nor a folder nested inside the game or screenshots being copied.
 */
function guardOutputRoot(outputRoot: string): void {
  if (outputRoot === sourceRoot) {
    throw new Error(`${GAME_TITLE}: output folder must not be the entry folder itself`);
  }
  for (const folder of BUNDLED_FOLDERS) {
    const guarded = join(sourceRoot, folder);
    if (outputRoot === guarded || outputRoot.startsWith(guarded + sep)) {
      throw new Error(`${GAME_TITLE}: output folder must not sit inside ${folder}/`);
    }
  }
}

/**
 * Copy one folder tree, visiting names in plain sorted order so the walk
 * never depends on filesystem listing order. Only regular files and
 * directories travel; anything stranger stops the run instead of being
 * silently bundled. Returns how many files were copied.
 */
function copyTree(fromDir: string, toDir: string): number {
  mkdirSync(toDir, { recursive: true });
  let copied = 0;
  // Explicit code unit order, never locale order, on every machine.
  const names = readdirSync(fromDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of names) {
    const fromPath = join(fromDir, name);
    const toPath = join(toDir, name);
    const info = statSync(fromPath);
    if (info.isDirectory()) {
      copied += copyTree(fromPath, toPath);
    } else if (info.isFile()) {
      copyFileSync(fromPath, toPath);
      copied += 1;
    } else {
      throw new Error(`${GAME_TITLE}: refusing to bundle non file entry ${fromPath}`);
    }
  }
  return copied;
}

/**
 * Assemble the bundle: fresh copies of both folders, then the dossier the
 * vendored builder derives from those copies, written beside them.
 */
function bundleEntry(): void {
  const outputRoot = chooseOutputRoot();
  guardOutputRoot(outputRoot);
  mkdirSync(outputRoot, { recursive: true });

  // Drop leftovers from an earlier run so stale files cannot sneak into
  // the dossier or make two runs over the same sources disagree.
  for (const folder of BUNDLED_FOLDERS) {
    const stale = join(outputRoot, folder);
    if (existsSync(stale)) rmSync(stale, { recursive: true, force: true });
  }
  const staleDossier = join(outputRoot, 'dossier.json');
  if (existsSync(staleDossier)) rmSync(staleDossier, { force: true });

  const counts: string[] = [];
  for (const folder of BUNDLED_FOLDERS) {
    const files = copyTree(join(sourceRoot, folder), join(outputRoot, folder));
    counts.push(`${folder} ${files} files`);
  }

  const dossier = buildDossier(outputRoot, DOSSIER_CAPS);
  writeFileSync(join(outputRoot, 'dossier.json'), dossier);

  console.log(`${GAME_TITLE}: bundled ${counts.join(', ')} plus dossier.json (${dossier.length} bytes)`);
}

bundleEntry();
