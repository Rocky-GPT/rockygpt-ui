import { expect, test } from 'playwright/test';

// Why does a question in Safari's engine sometimes bring no answer? Never merge this file.
for (let n = 1; n <= 70; n += 1) {
  test(`question ${n}`, async ({ page }, info) => {
    const seen: string[] = [];
    const began = Date.now();
    const note = (what: string) => seen.push(`${Date.now() - began}:${what}`);
    page.on('request', (r) => r.url().includes('/api/chat') && note('request'));
    page.on('response', (r) => r.url().includes('/api/chat') && note(`response ${r.status()}`));
    page.on('requestfinished', (r) => r.url().includes('/api/chat') && note('finished'));
    page.on('requestfailed', (r) => r.url().includes('/api/chat') && note(`failed ${r.failure()?.errorText}`));
    page.on('pageerror', (e) => note(`pageerror ${e.message}`));
    page.on('framenavigated', (f) => note(`navigated ${f.url()}`));
    await page.addInitScript(() => {
      window.localStorage.setItem('rockygpt_welcome_seen', 'true');
      const w = window as typeof window & { told: string[] };
      w.told = [];
      for (const kind of ['input', 'keydown', 'click', 'submit', 'focusin', 'focusout']) {
        document.addEventListener(
          kind,
          (e) => w.told.push(`${Math.round(performance.now())}:${kind}:${(e.target as HTMLElement).id || (e.target as HTMLElement).tagName}`),
          true
        );
      }
    });
    await page.route('**/api/chat', async (route) => {
      note('route');
      await route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({
          requestId: 'clear-error-test',
          error: { code: 'invalid_model_output', message: 'Generic upstream failure.', retryable: true },
        }),
      });
      note('fulfilled');
    });
    await page.goto('/');
    note('loaded');
    const box = page.getByRole('textbox', { name: 'Message RockyGPT' });
    await box.fill('How can I contact Financial Aid?');
    note('filled');
    if (n % 2) await page.getByRole('button', { name: 'Send message', exact: true }).click();
    else await box.press('Enter');
    note('sent');
    const alert = page.getByRole('alert').filter({ hasText: 'Support ID:' });
    try {
      await expect(alert).toBeVisible();
    } catch (error) {
      const state = await page.evaluate(() => ({
        told: (window as typeof window & { told: string[] }).told,
        box: document.querySelector<HTMLInputElement>('#chat-input')?.value,
        send: document.querySelector<HTMLButtonElement>('[aria-label="Send message"]')?.disabled,
        stop: Boolean(document.querySelector('[aria-label="Stop response"]')),
        words: document.querySelector('main')?.innerText.slice(0, 300),
      }));
      console.log('LOST', info.project.name, n, JSON.stringify({ seen, state }));
      throw error;
    }
  });
}
