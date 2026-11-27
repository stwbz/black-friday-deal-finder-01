// Phone screenshot via Chrome DevTools Protocol (no deps — Node's global
// WebSocket). Plain headless --screenshot cannot capture a scrolled page:
// an anchor/JS scroll before first paint leaves the frame blank, and a
// delayed scroll fires after --screenshot already took the picture.
// CDP lets us navigate, wait for paint, scroll, wait again, then capture.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 9333;

const server = spawn('python3', ['-m', 'http.server', '8123', '--directory', 'app'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const chrome = spawn(
  CHROME,
  ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, '--window-size=390,910', 'about:blank'],
  { stdio: 'ignore' },
);
await new Promise((r) => setTimeout(r, 1500));

try {
  const list = await (await fetch(`http://localhost:${PORT}/json`)).json();
  const page = list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id).res(m.result);
      pending.delete(m.id);
    }
  };
  await new Promise((r) => { ws.onopen = r; });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 910, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://localhost:8123/' });
  await new Promise((r) => setTimeout(r, 2500));
  // Align the grid's top edge exactly with the bottom of the sticky filter
  // bar, measured live: scrollY = grid absolute top - filter bar height.
  // The previous fixed offset (-64) left the first card's top hidden behind
  // the ~281px-tall mobile filter bar, so only its bottom ("with Miles" +
  // "View at Best Buy") showed as an orphan. Viewport 390x910 fits both
  // cards whole above the tab bar: 281 filter + 281 card + 12 gap + 279
  // card + 50 tab bar = 903, 7px slack.
  await send('Runtime.evaluate', {
    expression: `(() => { const f = document.getElementById('filters').getBoundingClientRect().height; const g = document.getElementById('grid').getBoundingClientRect().top + window.scrollY; window.scrollTo(0, g - f); return 'scrolled:' + window.scrollY; })()`,
    returnByValue: true,
  });
  await new Promise((r) => setTimeout(r, 900));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('screenshots/04-phone.png', Buffer.from(shot.data, 'base64'));
  console.log('phone shot saved');
} finally {
  chrome.kill();
  server.kill();
}
