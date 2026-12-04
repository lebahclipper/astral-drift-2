// Astral Drift — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ beside it into /output
// (or $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Serve the game locally first with any static server, e.g. from game/:
//   python3 -m http.server 8080
// then build the hand-in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: the dossier text budget plus the same limits
// the gate checks on the game files and the screenshots.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:');
    for (const line of listProblems(out)) console.error(`  ${line}`);
    console.error(`(buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A plain-English pre-flight over the hand-in, so a local run reports every
// problem at once instead of only the first one buildDossier meets.
function listProblems(dir: string): string[] {
  const found: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) {
    found.push('dossier: game/index.html is missing (the page a browser opens)');
  } else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${fmt(lstatSync(indexPath).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  let gameEntries = 0;
  let gameBytes = 0;
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      gameEntries++;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) gameBytes += lstatSync(p).size;
      else found.push(`dossier: game/${p.slice(gameDir.length + 1)} is a symbolic link or special file (game/ holds plain files only)`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  if (gameEntries > 993) found.push(`dossier cap: game/ has ${fmt(gameEntries)} files and directories (max 993)`);
  if (gameBytes > 50331648) found.push(`dossier cap: game/'s files come to ${fmt(gameBytes)} bytes (max 50,331,648)`);

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (it holds the game screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir)
      .filter((n) => !n.startsWith('.'))
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) {
      found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const p = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(p).size > Math.min(262144, DOSSIER_MAX_BYTES)) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(lstatSync(p).size)} bytes (max 262,144)`);
      }
      // Whether the file is really a PNG or JPEG is buildDossier's check;
      // this reporter only lists the caps and the naming rules.
    }
  }
  return found;
}
