import { expect, test, type Page } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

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
  await expect(page.getByRole('textbox', { name: `Message ${APP_NAME}` })).toBeVisible();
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
  const box = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await box.fill('when is the gym open');
  const send = page.getByRole('button', { name: 'Send message', exact: true });
  await expect(send).toBeDisabled();

  load();
  await expect(send).toBeEnabled();
  await expect(box).toHaveValue('when is the gym open');
});

/** A weak network: some of the page's files do not arrive. */
async function loseFiles(
  page: Page,
  isLost: (file: { name: string; askedBefore: number; seconds: number }) => boolean,
) {
  const asked = new Map<string, number>();
  const start = Date.now();
  await page.route(/\/_next\/.*\.(js|css)/, async (route) => {
    const name = route.request().url();
    const askedBefore = asked.get(name) ?? 0;
    asked.set(name, askedBefore + 1);
    if (isLost({ name, askedBefore, seconds: (Date.now() - start) / 1000 })) {
      await route.abort('connectionfailed');
    } else {
      await route.continue();
    }
  });
}

async function expectStarted(page: Page) {
  await page.waitForFunction(
    () => document.readyState === 'complete' && document.querySelector('form') && !document.getElementById('splash'),
    undefined,
    { timeout: 15_000 },
  );
  await page.getByRole('textbox', { name: `Message ${APP_NAME}` }).fill('when is the gym open');
  await expect(page.getByRole('button', { name: 'Send message', exact: true })).toBeEnabled();
  await expect(page.locator('body')).toHaveCSS('margin', '0px');
}

// One lost file left the logo on the screen without end.
test('the page starts when its first script is lost', async ({ page }) => {
  // Safari remembers that this script failed, also after the page has loaded again.
  let first = '';
  await loseFiles(page, ({ name, askedBefore }) => {
    if (name.includes('.js')) first ||= name;
    return name === first && askedBefore === 0;
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expectStarted(page);
});

test('the page starts when a script is lost while the style sheet is still coming', async ({ page, request }) => {
  // The program that watches for lost files waits for the style sheet, so it misses this one at first.
  const lost = (await (await request.get('/')).text()).match(/<script src="([^"]+)" async/)![1];
  await loseFiles(page, ({ name, askedBefore }) => name.endsWith(lost) && askedBefore === 0);
  await page.route(/\/_next\/.*\.css/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expectStarted(page);
});

test('the page starts when every file is lost once', async ({ page }) => {
  await loseFiles(page, ({ askedBefore }) => askedBefore === 0);
  await page.goto('/', { waitUntil: 'commit' });
  await expectStarted(page);
});

test('the page starts when the network is back after some seconds', async ({ page }) => {
  // The style sheet comes last. It needs no new page, but the scripts do.
  await loseFiles(page, ({ name, seconds }) => seconds < (name.includes('.css') ? 3 : 1));
  await page.goto('/', { waitUntil: 'commit' });
  await expectStarted(page);
});

test('an old page loads again when the server no longer has its files', async ({ page }) => {
  let pages = 0;
  await page.route('/', (route) => {
    pages += 1;
    return route.continue();
  });
  await page.route(/\/_next\/.*\.js/, (route) =>
    pages < 2 ? route.fulfill({ status: 404, body: 'Not found' }) : route.continue());
  await page.goto('/', { waitUntil: 'commit' });
  await expectStarted(page);
  expect(pages).toBe(2);
});

test('a page that can never start is loaded again three times, not without end', async ({ page }) => {
  // A very old phone gets every file and still can't start the program.
  let pages = 0;
  await page.clock.install();
  await page.route('/', (route) => {
    pages += 1;
    return route.continue();
  });
  await page.route(/\/_next\/.*\.js/, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/');
  for (let step = 0; step < 20; step += 1) {
    await page.clock.runFor(10_000);
    await page.waitForTimeout(100);
  }
  expect(pages).toBe(4);
  // The logo alone would not tell anybody what to do.
  const sentence = page.getByText('This is taking a while.');
  await expect(sentence).toBeHidden();
  await sentence.evaluate((element) => element.getAnimations().forEach((wait) => wait.finish()));
  await expect(sentence).toBeVisible();
  await expect(sentence).toContainText('call 911');
});

test('a lost file never takes away what somebody is typing', async ({ page }) => {
  await page.goto('/');
  await expectStarted(page);
  let hasLoadedAgain = false;
  page.on('framenavigated', () => {
    hasLoadedAgain = true;
  });
  await page.evaluate(() => {
    for (const file of ['script[src*="/_next/"]', 'link[rel="stylesheet"]']) {
      document.querySelector(file)!.dispatchEvent(new Event('error'));
    }
  });
  // In Firefox a style sheet can fail after the chat has started. It is put in without a new page,
  // under a name that still tells Vercel which version of the site it belongs to.
  await expect(page.locator('link[rel="stylesheet"][href$="?dpl=dpl_test&again"]')).toHaveCount(1);
  await page.waitForTimeout(1_000);
  expect(hasLoadedAgain).toBe(false);
  await expect(page.getByRole('textbox', { name: `Message ${APP_NAME}` })).toHaveValue('when is the gym open');
  await expect(page.locator('body')).toHaveCSS('margin', '0px');
});

test('the browser does not remember questions for the next person', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await expect(box).toHaveAttribute('autocomplete', 'off');
});
