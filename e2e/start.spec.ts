import { expect, test, type Page } from 'playwright/test';

// The welcome tour says nearly the same, with a small "guide".
const lineUnderLogo = (page: Page) =>
  page.getByText('Your AI Guide to Ramapo College', { exact: true });

test('the logo is on the screen before the program has loaded', async ({ browser }) => {
  // On a slow phone the program needs over 2 seconds. Without JavaScript the page stays as it is
  // in that time.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(lineUnderLogo(page)).toBeVisible();
  await context.close();
});

test('the logo makes room for the chat', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('textbox', { name: 'Message RockyGPT' })).toBeVisible();
  await expect(lineUnderLogo(page)).toHaveCount(0);
});

test('search engines stay out until the college has said yes', async ({ request }) => {
  for (const address of ['/', '/about', '/privacy']) {
    const page = await (await request.get(address)).text();
    expect(page, address).toContain('<meta name="robots" content="noindex, nofollow"/>');
  }
});
