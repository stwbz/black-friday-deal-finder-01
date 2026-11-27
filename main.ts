// CutCheck — Black Friday deal finder, make.fun entry (Node 22, stdlib only).
//
// The site itself is the plain static files in app/ next to this file: no
// build step, no network loads, deals as data in app/. This program hands
// the entry in: it copies app/ and screenshots/ into the output directory
// and writes dossier.json there with the vendored make.fun dossier library.
// The grader runs this program twice and both runs must write identical
// bytes, so there is no timestamp, no randomness and nothing read from the
// environment except the output directory itself.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a readable message when the entry is incomplete, instead
// of letting the dossier builder throw halfway through the copy.
if (!existsSync(join(root, 'app', 'index.html'))) {
  throw new Error('main.ts: app/index.html is missing — the site cannot be handed in without it');
}
const shots = existsSync(join(root, 'screenshots'))
  ? readdirSync(join(root, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n) && !n.startsWith('.'))
  : [];
if (shots.length === 0) {
  throw new Error('main.ts: screenshots/ holds no image — the first screenshot is the cover');
}

mkdirSync(outDir, { recursive: true });

rmSync(join(outDir, 'app'), { recursive: true, force: true });
cpSync(join(root, 'app'), join(outDir, 'app'), { recursive: true });

rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
