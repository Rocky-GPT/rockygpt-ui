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

test('a question typed before the program has loaded is kept', async ({ page }) => {
  let load = () => {};
  const loading = new Promise<void>((resolve) => {
    load = resolve;
  });
  await page.route('**/*.js*', async (route) => {
    await loading;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const box = page.getByRole('textbox', { name: 'Message RockyGPT' });
  await box.fill('when is the gym open');
  const send = page.getByRole('button', { name: 'Send message', exact: true });
  await expect(send).toBeDisabled();

  load();
  await expect(send).toBeEnabled();
  await expect(box).toHaveValue('when is the gym open');
});

test('when a file of the program does not arrive, the page loads again by itself', async ({ page }) => {
  // One lost file left the logo on the screen without end.
  let isLost = false;
  await page.route('**/_next/**/*.js*', async (route) => {
    if (isLost) return route.continue();
    isLost = true;
    await route.abort('connectionfailed');
  });
  await page.goto('/', { waitUntil: 'commit' });
  // Safari's engine was still on the first try when the question was typed, so it types again.
  await expect(async () => {
    await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('when is the gym open');
    const send = page.getByRole('button', { name: 'Send message', exact: true });
    await expect(send).toBeEnabled({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await expect(lineUnderLogo(page)).toHaveCount(0);
});

test('the browser does not remember questions for the next person', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('textbox', { name: 'Message RockyGPT' });
  await expect(box).toHaveAttribute('autocomplete', 'off');
});
