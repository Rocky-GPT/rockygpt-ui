import { expect, test, type Page } from 'playwright/test';
import { ask } from './support/ask';

const ROWS = Array.from({ length: 30 }, (_, row) => `| Fee number ${row + 1} | $${row + 100}.00 |`);
const PRICES = [
  '[Cost Information](https://www.ramapo.edu/student-accounts/costinfo/)  \n**Cost Information**  \nThe [Board of Trustees](https://www.ramapo.edu/board/) sets tuition and fees every year in June.',
  `| Fee | Price |\n| --- | --- |\n${ROWS.join('\n')}\n| Parking permit for a year | $250.00 |`,
  'More about it: [fee descriptions](https://www.ramapo.edu/student-accounts/fees/).',
].join('\n\n');
const OFFICE = '[Student Accounts](https://www.ramapo.edu/student-accounts/)  \nPhone — (201) 684-7495';

async function openChat(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem('rockygpt_welcome_seen', 'true');
    // No browser lets a test look into the real one without asking.
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => Object.assign(window, { copied: text }) },
    });
  });
}

async function getAnswer(page: Page, answer: string) {
  await openChat(page);
  await page.route('**/api/chat', (route) =>
    route.fulfill({ json: { requestId: 'folded-sources-test', answer, citations: [] } }));
  await page.goto('/');
  await ask(page, 'how much is a parking permit');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
}

const cell = (page: Page, name: string) => page.getByRole('cell', { name, exact: true });

test('a long source shows the lines that fit the answer, and all of it after a tap', async ({ page }) => {
  await getAnswer(page, `A parking permit is $250.00 for a year.\n\n${PRICES}\n\n${OFFICE}`);
  const more = page.getByRole('button', { name: 'Show more of Cost Information' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await expect(cell(page, 'Parking permit for a year')).toBeInViewport();
  await expect(cell(page, 'Fee number 1')).not.toBeInViewport();
  // A few lines need no button.
  await expect(page.getByRole('button', { name: /^Show/ })).toHaveCount(1);
  await expect(page.getByRole('link', { name: '(201) 684-7495' })).toBeInViewport();

  await more.click();
  const less = page.getByRole('button', { name: 'Show less of Cost Information' });
  await expect(less).toHaveAttribute('aria-expanded', 'true');
  await cell(page, 'Fee number 1').scrollIntoViewIfNeeded();
  await expect(cell(page, 'Fee number 1')).toBeInViewport();
  await less.click();
  await expect(page.getByRole('link', { name: 'Cost Information' })).toBeInViewport();
});

test('what comes from the same page stands below one link', async ({ page }) => {
  const dish = (name: string) => `[Birch](https://ramapo.sodexomyway.com/birch)  \nDinner · ${name}`;
  await getAnswer(page, `Birch has pizza and soup tonight.\n\n${dish('Pizza')}\n\n${dish('Soup')}\n\n${OFFICE}`);
  await expect(page.getByRole('link', { name: 'Birch', exact: true })).toHaveCount(1);
  await expect(page.getByText('Dinner · Pizza', { exact: true })).toBeInViewport();
  await expect(page.getByText('Dinner · Soup', { exact: true })).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Student Accounts', exact: true })).toBeInViewport();
});

test('a copied answer has the whole source, and not the word on the button', async ({ page }) => {
  await getAnswer(page, `A parking permit is $250.00 for a year.\n\n${PRICES}`);
  await page.getByRole('button', { name: 'Copy answer' }).click();
  await page.waitForFunction(() => 'copied' in window);
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(copied).toContain('Fee number 1\t$100.00');
  expect(copied).toContain('Parking permit for a year\t$250.00');
  expect(copied).not.toContain('Show more');
});

test('a link further down opens its source when the keyboard gets there', async ({ page }) => {
  await getAnswer(page, `Fee number 1 is $100.00.\n\n${PRICES}`);
  await expect(page.getByRole('button', { name: 'Show more of Cost Information' })).toBeVisible();
  await page.getByRole('link', { name: 'fee descriptions' }).focus();
  await expect(page.getByRole('button', { name: 'Show less of Cost Information' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'fee descriptions' })).toBeInViewport();
});

test('a link in the lines above opens its source when the keyboard gets there', async ({ page }) => {
  await getAnswer(page, `A parking permit is $250.00 for a year.\n\n${PRICES}`);
  const link = page.getByRole('link', { name: 'Board of Trustees' });
  await expect(cell(page, 'Parking permit for a year')).toBeInViewport();
  await expect(link).not.toBeInViewport();
  await link.focus();
  await expect(page.getByRole('button', { name: 'Show less of Cost Information' })).toBeVisible();
  await expect(link).toBeInViewport();
});

test('paper shows every line', async ({ page }) => {
  await getAnswer(page, `A parking permit is $250.00 for a year.\n\n${PRICES}`);
  const height = () => page.locator('[id^="answer-"]').evaluate((answer) => answer.scrollHeight);
  const onScreen = await height();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('Show more')).toBeHidden();
  expect(await height()).toBeGreaterThan(onScreen + 500);
});

test('sources without a word of the bot are the answer, so nothing is folded', async ({ page }) => {
  await getAnswer(page, `${PRICES}\n\n${OFFICE}`);
  await expect(cell(page, 'Parking permit for a year')).toBeAttached();
  await expect(page.getByRole('button', { name: /^Show/ })).toHaveCount(0);
});

test('in an emergency nothing waits behind a button', async ({ page }) => {
  await openChat(page);
  const steps = 'Call 911 right now and tell them where you are.';
  const frame = (event: string, data: object) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      contentType: 'text/event-stream',
      body:
        frame('safety', { answer: steps, citations: [] }) +
        frame('result', { answer: `${steps}\n\n${PRICES}`, citations: [], requestId: 'emergency' }),
    }));
  await page.goto('/');
  await ask(page, 'where is narcan my friend wont wake up');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await expect(cell(page, 'Parking permit for a year')).toBeAttached();
  await expect(page.getByRole('button', { name: /^Show/ })).toHaveCount(0);
});
