import { expect, test, type Page } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

async function askFor(page: Page, answer: string) {
  await page.addInitScript(() => {
    window.localStorage.setItem('rockygpt_welcome_seen', 'true');
    // No browser lets a test look into the real one without asking.
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => Object.assign(window, { copied: text }) },
    });
  });
  await page.route('**/api/chat', (route) =>
    route.fulfill({ json: { requestId: 'copy-and-print-test', answer, citations: [] } }));
  await page.goto('/');
  const box = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await box.fill('when is the library open');
  await box.press('Enter');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
}

test('a copied answer holds words and addresses, and no signs of Markdown', async ({ page }) => {
  await askFor(page, [
    '**The library is open until 9 PM today.**',
    '## How to get a laptop',
    '1. Go to the *front desk*.\n2. Show your ID.',
    '- Quiet rooms are on floor 3.\n- See the [library page](https://www.ramapo.edu/library/) or ramapo.edu/map.',
    '| Day | Hours |\n| --- | --- |\n| Friday | 8 AM to 9 PM |',
    'Call (201) 684-7570 or write to library@ramapo.edu.',
  ].join('\n\n'));
  await page.getByRole('button', { name: 'Copy answer' }).click();
  await page.waitForFunction(() => 'copied' in window);
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(copied.split('\n').map((line) => line.trim()).filter(Boolean)).toEqual([
    'The library is open until 9 PM today.',
    'How to get a laptop',
    '1. Go to the front desk.',
    '2. Show your ID.',
    '- Quiet rooms are on floor 3.',
    '- See the library page (https://www.ramapo.edu/library/) or ramapo.edu/map.',
    'Day\tHours',
    'Friday\t8 AM to 9 PM',
    'Call (201) 684-7570 or write to library@ramapo.edu.',
  ]);
  const said = page.getByRole('status').filter({ hasText: /^Copied$/ });
  await expect(said).toBeVisible();
  await expect(said).toHaveCount(0);
  // The copy that was needed for a moment is gone again.
  await expect(page.locator('[id^="answer-"]')).toHaveCount(1);
});

test('nothing covers a printed answer', async ({ page }) => {
  await askFor(page, 'The library is open until 9 PM today.');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('region', { name: 'Ask a question' })).toBeHidden();
  // A header that sticks to the screen lay over a line on one of the later pages.
  await expect(page.getByRole('banner')).toHaveCSS('position', 'static');
});
