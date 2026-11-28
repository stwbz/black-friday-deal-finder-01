// Screenshot script for the CutCheck entry. Run from the entry dir:
//   node screenshot.mjs
// Serves app/ on :8123, captures the 4 planned screenshots with the
// Playwright Chromium binary (headless --screenshot), then converts any
// PNG over 256 KiB to JPEG quality 85 via PIL. Exits non-zero if a
// screenshot is missing or still oversize.
import { spawn } from 'node:child_process';
import { existsSync, statSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';

const chromium = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const shots = [
  { name: '01-cover.png', url: 'http://localhost:8123/', width: 1280, height: 1020 },
  { name: '02-filtered.png', url: 'http://localhost:8123/?discount=50', width: 1280, height: 1020 },
  // Anchor jump switches to the compare view. Taller viewport shows the
  // search box + all 20 compare rows (table bottom sits at doc y≈1171,
  // measured live; 1190 leaves a small margin below the last row).
  { name: '03-compare.png', url: 'http://localhost:8123/#compare', width: 1280, height: 1190 },
  // Phone (04) is NOT captured here: plain headless --screenshot cannot
  // capture a scrolled page (blank frame). Run `node shot-phone.mjs`
  // (CDP: navigate, wait for paint, scroll, capture) after this script.
];

const server = spawn('python3', ['-m', 'http.server', '8123', '--directory', 'app'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

try {
  for (const s of shots) {
    const args = [
      '--headless=new', '--disable-gpu', '--no-sandbox',
      `--window-size=${s.width},${s.height}`,
      '--virtual-time-budget=5000',
      `--screenshot=screenshots/${s.name}`, '--hide-scrollbars',
      s.url,
    ];
    execSync(`${chromium} ${args.join(' ')}`, { stdio: 'pipe' });
    console.log('captured', s.name, statSync(`screenshots/${s.name}`).size, 'bytes');
  }
} finally {
  server.kill();
}

// Convert oversize PNGs to JPEG q85 (screenshots must be <= 256 KiB).
for (const s of shots) {
  const p = `screenshots/${s.name}`;
  if (existsSync(p) && statSync(p).size > 262144) {
    const jpg = p.replace(/\.png$/, '.jpg');
    execSync(`python3 -c "from PIL import Image; Image.open('${p}').convert('RGB').save('${jpg}', quality=85)"`);
    unlinkSync(p);
    console.log('converted', p, '->', jpg, statSync(jpg).size, 'bytes');
  }
  const final = existsSync(p) ? p : p.replace(/\.png$/, '.jpg');
  const size = statSync(final).size;
  if (size > 262144) throw new Error(`${final} still ${size} bytes > 256 KiB`);
}
console.log('done — all screenshots within limits');
