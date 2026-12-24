// One look, not for merging: a file of the page's program gets lost on the way, as on a weak network.
import http from 'node:http';
import * as playwright from 'playwright';
const [engine, target, label] = process.argv.slice(2);
const browser = await playwright[engine].launch({ executablePath: process.env.BROWSER_FILE || undefined });
const watch = () => {
  addEventListener('error', (e) => e.target !== window && console.log(`ERROR EVENT ${e.target.tagName} ${(e.target.src || e.target.href || '').split('/').pop().slice(0, 30)} ${document.readyState}`), true);
  addEventListener('pagehide', () => console.log('PAGEHIDE'));
  document.addEventListener('DOMContentLoaded', () => console.log('DOM READY'));
  addEventListener('load', () => console.log(`LOAD splash ${Boolean(document.getElementById('splash'))}`));
};
async function visit(name, isLost, how) {
  let count = 0; let lost = 0; const log = []; const began = Date.now();
  const note = (t) => log.push(`${((Date.now() - began) / 1000).toFixed(1)}s ${t}`);
  const server = http.createServer((req, res) => {
    if (req.url === '/') note('server: page asked');
    if (how !== 'tool' && /\/_next\/.*\.(js|css)/.test(req.url)) {
      count += 1;
      if (isLost(req.url, count, lost)) {
        lost += 1; note(`server: lost ${req.url.split('/').pop().slice(0, 30)}`);
        if (how === 'cut') { res.writeHead(200, { 'Content-Type': 'application/javascript', 'Content-Length': 5000 }); res.write('/* half'); setTimeout(() => res.destroy(), 30); } else req.socket.destroy();
        return;
      }
    }
    const up = http.request({ host: '127.0.0.1', port: target, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${target}`, connection: 'close' } }, (r) => { const h = { ...r.headers }; if (h['content-security-policy']) h['content-security-policy'] = h['content-security-policy'].replace(/;?\s*upgrade-insecure-requests/, ''); delete h['strict-transport-security']; res.writeHead(r.statusCode, h); r.pipe(res); });
    up.on('error', () => res.destroy()); req.pipe(up);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const context = await browser.newContext({ ...playwright.devices['iPhone 13'], defaultBrowserType: undefined });
  const page = await context.newPage();
  await page.addInitScript(watch);
  if (how === 'tool') await page.route('**/_next/**', (route) => { const url = route.request().url(); if (/\.(js|css)/.test(url)) { count += 1; if (isLost(url, count, lost)) { lost += 1; note(`tool: lost ${url.split('/').pop().slice(0, 30)}`); return route.abort('connectionfailed'); } } return route.continue(); });
  page.on('framenavigated', () => note('page opened'));
  page.on('request', (r) => r.isNavigationRequest() && note('page asked'));
  page.on('requestfailed', (r) => note(`failed ${r.url().split('/').pop().slice(0, 40)} ${r.failure()?.errorText}`));
  page.on('pageerror', (e) => note('error ' + String(e).slice(0, 120)));
  page.on('console', (m) => { if (/^(ERROR EVENT|PAGEHIDE|DOM READY|LOAD)/.test(m.text()) || m.type() === 'error') note(`${m.type()} ${m.text().slice(0, 150)}`); });
  await page.goto(how === 'tool' ? `http://localhost:${target}/` : `http://127.0.0.1:${server.address().port}/`, { waitUntil: 'commit' }).catch((e) => note('goto: ' + String(e).split('\n')[0]));
  const alive = () => page.evaluate(() => { const box = document.querySelector('form input, form textarea'); return document.readyState !== 'loading' && !document.getElementById('splash') && Boolean(box) && Object.keys(box).some((k) => k.startsWith('__react')); }).catch(() => false);
  let works = 0;
  for (let i = 0; i < 30 && !works; i += 1) { await page.waitForTimeout(200); if (await alive()) works = Date.now() - began; }
  const state = await page.evaluate(() => ({ came: performance.getEntriesByType('navigation')[0]?.type, again: sessionStorage.getItem('rockygpt_loaded_again'), ready: document.readyState, splash: Boolean(document.getElementById('splash')) })).catch((e) => String(e));
  console.log(`LOOK ${label} ${engine} ${name} (${how}): ${works ? `works after ${works} ms` : 'STUCK'}; lost ${lost} of ${count}; ${JSON.stringify(state)}`);
  if (!works || name === 'first file') console.log(`   LOOK ${log.slice(0, 45).join('\n   LOOK ')}`);
  await context.close(); server.closeAllConnections(); server.close();
}
for (const how of label === 'dev' ? ['tool', 'tool'] : ['ends', 'cut', 'tool']) {
  await visit('first file', (url, n) => n === 1, how);
  await visit('first program file', (url, n, lost) => /\.js/.test(url) && lost === 0, how);
  await visit('last program file', (url, n, lost) => /page|main-app/.test(url) && lost === 0, how);
  await visit('style sheet', (url, n, lost) => /\.css/.test(url) && lost === 0, how);
}
await visit('nothing lost', () => false, label === 'dev' ? 'tool' : 'ends');
await browser.close();
