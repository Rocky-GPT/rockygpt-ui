// Every file of the page gets lost once, one after the other; then all of them for three seconds; then a file that the server no longer has.
import http from 'node:http';
import { createRequire } from 'node:module';
const load = createRequire(process.env.FROM || '/home/user/scratch/ui_logo/package.json');
const playwright = load('playwright');
const [engine, target, label, only] = process.argv.slice(2);
const browser = await playwright[engine].launch({ executablePath: process.env.BROWSER_FILE || undefined });
let bad = 0;
const pass = (req, res) => {
  const up = http.request({ host: '127.0.0.1', port: target, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${target}`, connection: 'close' } }, (r) => {
      const h = { ...r.headers }; if (h['content-security-policy']) h['content-security-policy'] = h['content-security-policy'].replace(/;?\s*upgrade-insecure-requests/, ''); delete h['strict-transport-security'];
      res.writeHead(r.statusCode, h); r.pipe(res);
    });
    up.on('error', () => res.destroy()); req.pipe(up);
};
async function visit(name, answer, { path = "/", wait = 9000, real = false } = {}) {
  let pages = 0; let lost = 0; const asked = []; const log = []; const began = Date.now(); const note = (t) => log.push(`${((Date.now() - began) / 1000).toFixed(1)}s ${t}`);
  const server = http.createServer((req, res) => {
    if (req.headers['sec-fetch-dest'] === 'document' || req.headers.accept?.includes('text/html')) { pages += 1; note(`page asked ${req.url}`); }
    if (/\/_next\/.*\.(js|css)/.test(req.url)) {
      const file = decodeURIComponent(req.url.split('/_next/')[1]); const again = asked.filter((f) => f === file).length; asked.push(file);
      if (process.env.DPL && new URL(req.url, 'http://x').searchParams.get('dpl') !== process.env.DPL) { note(`wrong name ${req.url.slice(-40)}`); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('gone'); return; }
      const what = answer({ file, again, pages, ms: Date.now() - began });
      if (what === 'lost') { lost += 1; note(`lost ${file.split('/').pop().slice(0, 34)}`); req.socket.destroy(); return; }
      if (typeof what === 'number') { setTimeout(() => pass(req, res), what); return; }
      if (what === 'gone') { lost += 1; note(`gone ${file.split('/').pop().slice(0, 34)}`); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('gone'); return; }
    }
    pass(req, res);
  });
  server.on('upgrade', (req, socket, head) => {
    const up = http.request({ host: '127.0.0.1', port: target, path: req.url, headers: { ...req.headers, host: `localhost:${target}`, origin: `http://localhost:${target}` } });
    up.on('upgrade', (r, s) => { socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`); s.pipe(socket); socket.pipe(s); s.on('error', () => socket.destroy()); socket.on('error', () => s.destroy()); });
    up.on('error', () => socket.destroy()); up.end(head);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const context = await browser.newContext(engine === 'firefox' ? { viewport: { width: 390, height: 844 } } : { ...playwright.devices['iPhone 13'], defaultBrowserType: undefined });
  const page = await context.newPage();
  if (real) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.addInitScript(() => { addEventListener('error', (e) => e.target !== window && console.log(`EVENT ${e.target.tagName} ${e.target.rel || ''} ${document.readyState} logo ${Boolean(document.getElementById('splash'))}`), true); addEventListener('load', () => console.log('EVENT load')); });
  page.on('console', (m) => m.text().startsWith('EVENT') && note(m.text()));
  page.on('pageerror', (e) => note('error ' + String(e).slice(0, 100)));
  await page.goto(`http://127.0.0.1:${server.address().port}${path}`, { waitUntil: 'commit' }).catch((e) => note('goto: ' + String(e).split('\n')[0]));
  const alive = () => page.evaluate((isChat) => {
    const styled = getComputedStyle(document.body).margin === '0px' && [...document.styleSheets].length > 0;
    if (!isChat) return document.readyState === 'complete' && styled;
    const box = document.querySelector('form input, form textarea');
    return document.readyState !== 'loading' && !document.getElementById('splash') && styled && Boolean(box) && Object.keys(box).some((k) => k.startsWith('__react'));
  }, path === '/').catch(() => false);
  let works = 0;
  while (Date.now() - began < wait && !works) { await page.waitForTimeout(100); if (await alive()) works = Date.now() - began; }
  const files = [...new Set(asked)];
  await context.close(); server.closeAllConnections(); server.close();
  return { name, works, lost, pages, files, log };
}
const show = (r, good) => { if (!good) bad += 1; console.log(`LOOK ${label} ${engine} ${good ? 'ok ' : 'BAD'} ${r.name}: ${r.works ? `works after ${r.works} ms` : 'does not start'}; page asked ${r.pages} times, ${r.lost} answers lost`); if (!good || /style sheet/.test(r.name)) console.log(`   LOOK ${r.log.filter((l) => !/ lost /.test(l)).slice(0, 30).join('\n   LOOK ')}`); };
const plain = await visit('nothing lost', () => ''); show(plain, plain.works && plain.pages === 1);
console.log(`LOOK ${label} ${plain.files.length} files`);
if (!only || only === 'each') for (const file of plain.files) { const r = await visit(file.split('/').pop().slice(0, 40), (q) => (q.file === file && q.again === 0 ? 'lost' : '')); show(r, r.works); }
if (!only || only === 'more') {
  let r = await visit('all lost for 3 seconds', (q) => (q.ms < 3000 ? 'lost' : ''), { wait: 9000 }); show(r, r.works);
  r = await visit('scripts back after 1 second, style sheet after 3', (q) => (q.ms < (/\.css/.test(q.file) ? 3000 : 1000) ? 'lost' : ''), { wait: 9000 }); show(r, r.works);
  r = await visit('style sheet back after 1 second, scripts after 3', (q) => (q.ms < (/\.css/.test(q.file) ? 1000 : 3000) ? 'lost' : ''), { wait: 9000 }); show(r, r.works);
  for (const pause of [300, 1000]) {
    r = await visit(`all scripts lost at once, style sheet takes ${pause} ms`, (q) => (/\.css/.test(q.file) ? pause : q.again === 0 ? 'lost' : '')); show(r, r.works);
    r = await visit(`first script lost, style sheet takes ${pause} ms`, (q) => (/\.css/.test(q.file) ? pause : /webpack-|hmr-client/.test(q.file) && q.again === 0 ? 'lost' : '')); show(r, r.works);
    r = await visit(`old page, one script is gone, style sheet takes ${pause} ms`, (q) => (/\.css/.test(q.file) ? pause : /app\/page-/.test(q.file) && q.pages < 2 ? 'gone' : '')); show(r, r.works);
  }
  const main = plain.files.find((f) => /page-|app_page|_app_|page_tsx/.test(f)) ?? plain.files.at(-1);
  r = await visit(`old page, its file is gone (${main.split('/').pop().slice(0, 24)})`, (q) => (q.file === main && q.pages < 2 ? 'gone' : '')); show(r, r.works);
  r = await visit('a file that never comes back', (q) => (q.file === main ? 'gone' : ''), { wait: 8000 }); show(r, !r.works && r.pages <= 3);
  const css = plain.files.find((f) => /\.css/.test(f));
  r = await visit('style sheet of /about', (q) => (/\.css/.test(q.file) && q.again === 0 ? 'lost' : ''), { path: '/about' }); show(r, r.works);
  r = await visit('style sheet, all tries for 3 seconds', (q) => (q.file.startsWith(css) && q.ms < 3000 ? 'lost' : ''), { wait: 9000 }); show(r, r.works);
}
console.log(`LOOK ${label} ${engine} ${bad} bad`);
await browser.close();
