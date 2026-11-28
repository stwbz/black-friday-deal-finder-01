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
  // Align the result line ("Showing N of 53 deals · Checked 28 Nov") exactly
  // below the sticky bars, measured live: scrollY = result-row absolute top
  // - filter bar height - mobile top bar height. The mobile filter bar is
  // compact now (search + Filter & Sort button + one scrollable pill row),
  // so the stack is: 46 top bar + ~104 filters + ~20 result line + 281 card
  // + 12 gap + 279 card + 50 tab bar = ~792, inside the 910 viewport.
  await send('Runtime.evaluate', {
    expression: `(() => { const t = document.querySelector('.m-top').getBoundingClientRect().height; const f = document.getElementById('filters').getBoundingClientRect().height; const r = document.getElementById('resultRow').getBoundingClientRect().top + window.scrollY; window.scrollTo(0, r - f - t); return 'scrolled:' + window.scrollY; })()`,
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
