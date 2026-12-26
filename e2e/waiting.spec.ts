import { expect, test } from 'playwright/test';
import { ask } from './support/ask';

test.skip(
  Boolean(process.env.PLAYWRIGHT_BASE_URL),
  'these tests require the local deterministic brain stub'
);

test('while a student waits, the page says what the bot is reading', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  await page.goto('/');
  await ask(page, '__mock_v4_steps__');
  for (const line of [
    'Reading your question and the conversation so far.',
    'Searching Ramapo’s pages.',
    'Looking up dining hours (Dec 25, 2026).',
    'Reading “Room Change Process Information - Residence Life”.',
    'Checking the answer…',
  ]) {
    await expect(page.getByText(line, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('main').getByText('The answer about rooms.')).toBeVisible();
});
