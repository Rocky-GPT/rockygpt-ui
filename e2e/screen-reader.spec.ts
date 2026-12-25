import { expect, test, type Page } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

/**
 * What a student hears with a screen reader, and where the keyboard focus goes.
 *
 * Axe can't find these gaps: it looks at one still picture of the page, and it
 * passed every screen while the site read no answer out (12-23).
 */

type Heard = { role: string; text: string; pieces: number };

const ANSWER =
  'The library closes at **10 PM** tonight.\n\n| Day | Hours |\n| --- | --- |\n| Monday | 8 AM to 10 PM |';
const FOLLOW_UP = 'What are the weekend hours?';

/**
 * Notes what a screen reader says by itself: new text in a live region that was
 * on the page before. `pieces` counts the parts that it comes in. Orca says
 * every part by itself and in any order: "call 911" came last (12-23).
 */
async function listen(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('rockygpt_welcome_seen', 'true');
    const heard: { role: string; text: string; pieces: number }[] = [];
    Object.assign(window, { heard });
    const known = new Map<Element, string>();
    new MutationObserver(() => {
      document
        .querySelectorAll<HTMLElement>('[role="status"], [role="alert"]')
        .forEach((region) => {
          const text = region.innerText.trim();
          if (text && text !== known.get(region) && known.has(region)) {
            const words = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
            let pieces = 0;
            while (words.nextNode()) pieces += 1;
            heard.push({ role: region.getAttribute('role')!, text, pieces });
          }
          known.set(region, text);
        });
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

const heard = (page: Page) =>
  page.evaluate(() => (window as typeof window & { heard: Heard[] }).heard);

/** Gives the answers one after the other, and then the last one again and again. */
async function mockChat(page: Page, ...answers: string[]) {
  const queue = answers.length ? answers : [ANSWER];
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'screen-reader-test',
        answer: queue.length > 1 ? queue.shift() : queue[0],
        citations: [],
        uiActions: [],
        suggestedQuestions: [FOLLOW_UP],
      }),
    })
  );
}

const messageBox = (page: Page) => page.getByRole('textbox', { name: `Message ${APP_NAME}` });

async function ask(page: Page, question: string) {
  await messageBox(page).fill(question);
  await messageBox(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await listen(page);
});

test('a finished answer is read out once, whole and without markdown', async ({ page }) => {
  await page.clock.install();
  await mockChat(page);
  await page.goto('/');
  await ask(page, 'when does the library close');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  const readOut = async () => (await heard(page)).filter(({ text }) => text.includes('library'));
  await expect.poll(readOut).toHaveLength(1);
  const [{ role, text, pieces }] = await readOut();
  expect([role, pieces]).toEqual(['status', 1]);
  // Every line and every cell of a table ends with a short stop.
  expect(text.split(/\s+/).join(' ')).toBe(
    'The library closes at 10 PM tonight. Day, Hours. Monday, 8 AM to 10 PM'
  );

  // The copy goes away, so nobody meets the answer twice on the way through the page.
  await page.clock.fastForward('01:00');
  await expect(page.getByText('The library closes at', { exact: false })).toHaveCount(1);
});

test('an answer that comes in below the screen is read out too', async ({ page }) => {
  // With "reduce motion" it comes in one piece, and the browser had not drawn it yet.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockChat(page, 'The first answer fills more than the screen. '.repeat(200), 'You are welcome.');
  await page.goto('/');
  for (const [index, said] of ['The first answer', 'You are welcome.'].entries()) {
    await ask(page, 'thx');
    await expect(page.getByRole('button', { name: 'Copy answer' })).toHaveCount(index + 1);
    await expect.poll(async () => (await heard(page)).at(-1)?.text).toContain(said);
  }
});

test('the same answer twice is read out twice', async ({ page }) => {
  await mockChat(page, 'You are welcome.');
  await page.goto('/');
  for (const count of [1, 2]) {
    await ask(page, 'thx');
    await expect(page.getByRole('button', { name: 'Copy answer' })).toHaveCount(count);
    await expect
      .poll(async () => (await heard(page)).filter(({ text }) => text === 'You are welcome.'))
      .toHaveLength(count);
  }
});

test('an answer in Spanish is read with a Spanish voice, and the words of the college with an English one', async ({ page }) => {
  await mockChat(
    page,
    'La biblioteca está cerrada hoy y abre el 4 de enero.\n\n[Hours](https://www.ramapo.edu/library/hours/)\n\nThe library is closed from December 24 to January 3.',
    'You are welcome.'
  );
  await page.goto('/');
  await ask(page, '¿Está abierta la biblioteca?');
  const answer = page.locator('[id^="answer-"]').first();
  await expect(answer.getByText('La biblioteca está cerrada')).toHaveAttribute('lang', 'es');
  const collegeWords = answer.getByText('The library is closed');
  expect(await collegeWords.evaluate((words) => words.closest('[lang]')?.getAttribute('lang'))).toBe('en');
  await expect(page.getByText('¿Está abierta la biblioteca?')).toHaveAttribute('lang', 'es');
  const readOut = page.locator('[role="status"][lang]');
  await expect(readOut).toHaveAttribute('lang', 'es');

  await ask(page, 'thx');
  await expect(readOut).toHaveAttribute('lang', 'en');
});

test('emergency steps are read out at once, and not a second time with the answer', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the local deterministic brain stub');
  await page.goto('/');
  await ask(page, '__mock_v4_safety_stream__');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  const readOut = async () => (await heard(page)).filter(({ text }) => /911|Laurel Hall/.test(text));
  await expect.poll(readOut).toHaveLength(2);
  const [steps, rest] = await readOut();
  expect({ ...steps, text: steps.text.split(/\s+/).join(' ') }).toEqual({
    role: 'alert',
    text:
      'If you or someone else is in danger right now, call 911. ' +
      'Ramapo Public Safety (24/7 Emergency): 201-684-6666',
    pieces: 1,
  });
  expect(rest).toEqual({
    role: 'status',
    text: 'A box with naloxone hangs in the lobby of Laurel Hall.',
    pieces: 1,
  });
});

test('a chat that comes back with the page is not read out', async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      'rockygpt_session_messages',
      JSON.stringify([
        { id: '1', role: 'user', content: 'when does the library close' },
        { id: '2', role: 'assistant', content: 'The library closes at 10 PM tonight.' },
      ])
    );
  });
  await page.goto('/');
  await expect(messageBox(page)).toBeVisible();
  expect((await heard(page)).filter(({ text }) => text.includes('library'))).toEqual([]);
});

test('headings name the page and who wrote each message', async ({ page }) => {
  await mockChat(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(APP_NAME);
  await ask(page, 'when does the library close');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(APP_NAME);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'You said',
    `${APP_NAME} said`,
  ]);
});

test('a button that goes away with its click hands the keyboard to the message box', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop-chromium',
    'on a phone the on-screen keyboard would come up and cover the answer'
  );
  await mockChat(page);
  await page.goto('/');
  const copyButtons = page.getByRole('button', { name: 'Copy answer' });

  await page.getByRole('main').getByRole('button', { name: /Roadrunner Express/ }).press('Enter');
  await expect(copyButtons).toHaveCount(1);
  await expect(messageBox(page)).toBeFocused();

  await page.getByRole('button', { name: FOLLOW_UP }).press('Enter');
  await expect(copyButtons).toHaveCount(2);
  await expect(messageBox(page)).toBeFocused();

  await page.getByRole('button', { name: 'New chat' }).press('Enter');
  await expect(copyButtons).toHaveCount(0);
  await expect(messageBox(page)).toBeFocused();

  // One question that never gets an answer, and one that fails.
  await page.unroute('**/api/chat');
  await page.route('**/api/chat', () => {});
  await ask(page, 'when does the library close');
  await page.getByRole('button', { name: 'Stop response' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Stop response' })).toHaveCount(0);
  await expect(messageBox(page)).toBeFocused();

  await page.unroute('**/api/chat');
  await page.route('**/api/chat', (route) => route.abort('failed'));
  await ask(page, 'when does the library close');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await page.unroute('**/api/chat');
  await mockChat(page);
  await retry.press('Enter');
  await expect(copyButtons).toHaveCount(1);
  await expect(messageBox(page)).toBeFocused();
});

test('a click with the mouse leaves the message box alone', async ({ page }) => {
  await mockChat(page);
  await page.goto('/');
  await page.getByRole('main').getByRole('button', { name: /Roadrunner Express/ }).click();
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await expect(messageBox(page)).not.toBeFocused();
});
