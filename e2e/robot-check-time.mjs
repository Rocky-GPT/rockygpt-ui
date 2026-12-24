// How long does Vercel's robot check take in a real browser on the live site? Sends no question.
import { chromium } from 'playwright';
const browser = await chromium.launch();
const phone = { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 };
for (const [name, net, rate] of [['laptop', null, 1], ['slow phone', phone, 4]]) {
  for (let round = 0; round < 3; round += 1) {
    const page = await (await browser.newContext()).newPage();
    let sent = 0; let scriptBytes = 0;
    page.on('request', (r) => { if (r.url().endsWith('/api/chat')) sent += 1; });
    page.on('response', async (r) => { if (/c\.js/.test(r.url())) scriptBytes = (await r.body().catch(() => '')).length; });
    await page.goto('https://rockygpt.danielrajakumar.com/'); await page.waitForTimeout(2500);
    const cdp = await page.context().newCDPSession(page);
    if (net) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', net); }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const look = () => page.evaluate(async () => {
      let longest = 0; let last = performance.now(); let go = true;
      const tick = () => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; if (go) setTimeout(tick, 0); }; tick();
      const start = performance.now(); let end = 'sent';
      try { await fetch('/api/chat', { method: 'POST', signal: AbortSignal.abort() }); } catch (error) { end = error.name ?? error.type; }
      const took = performance.now() - start; await new Promise((r) => setTimeout(r, 30)); go = false;
      return `${Math.round(took)} ms (page blocked ${Math.round(longest)} ms, ${end})`;
    });
    console.log(`MEASURED ${name}: first ${await look()}; again ${await look()}; again ${await look()}; script ${scriptBytes} bytes; questions sent ${sent}`);
    await page.context().close();
  }
}
await browser.close();
