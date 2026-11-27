// QA-only quiz test (not submitted): navigate to #quiz, answer the 3
// questions with real clicks, press "Find my gifts", screenshot the picks.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 9334;

const server = spawn('python3', ['-m', 'http.server', '8123', '--directory', 'app'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const chrome = spawn(
  CHROME,
  ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, '--window-size=1280,900', 'about:blank'],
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
  await send('Page.navigate', { url: 'http://localhost:8123/#quiz' });
  await new Promise((r) => setTimeout(r, 2000));
  const clicked = await send('Runtime.evaluate', {
    expression: `
      document.querySelector('.opts[data-q="who"] .opt[data-v="kids"]').click();
      document.querySelector('.opts[data-q="budget"] .opt[data-v="100"]').click();
      document.querySelector('.opts[data-q="want"] .opt[data-v="deal"]').click();
      document.getElementById('quizGo').click();
      document.getElementById('quizResult').children.length + ' picks: ' +
        [...document.querySelectorAll('#quizResult .card h3')].map(h => h.textContent).join(' | ')
    `,
    returnByValue: true,
  });
  console.log('quiz result:', clicked.result.value);
  await new Promise((r) => setTimeout(r, 600));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/tmp/quiz.png', Buffer.from(shot.data, 'base64'));
  console.log('quiz shot saved to /tmp/quiz.png');
} finally {
  chrome.kill();
  server.kill();
}
