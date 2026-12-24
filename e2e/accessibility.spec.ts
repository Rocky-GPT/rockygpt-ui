import axeCore, { type AxeResults } from 'axe-core';
import { expect, test, type Locator, type Page, type Route } from 'playwright/test';
import { ask } from './support/ask';
import { APP_NAME } from '../lib/app-name';

const CHAT_QUESTION = 'When does the library close?';
const CHAT_ANSWER = 'The library closes at 10 PM tonight.';
const FOLLOW_UP_QUESTION = 'What are the weekend hours?';
const CHAT_REQUEST_ID = '4c5ea21c-caa2-4bd9-9cdb-f4145e7b2bb7';

function successfulChatResponse() {
  return {
    requestId: CHAT_REQUEST_ID,
    answer: CHAT_ANSWER,
    citations: [],
    route: 'standard',
    uiActions: [],
    suggestedQuestions: [FOLLOW_UP_QUESTION],
  };
}

async function fulfillSuccessfulChat(route: Route) {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(successfulChatResponse()),
  });
}

async function mockChatApi(page: Page) {
  await page.route('**/api/chat', async (route) => {
    const request = route.request();
    const body = request.postDataJSON() as { messages?: { role: string; content: string }[] };

    expect(request.method()).toBe('POST');
    expect(body.messages?.at(-1)).toEqual({ role: 'user', content: CHAT_QUESTION });

    await fulfillSuccessfulChat(route);
  });
}

async function expectNoHighImpactAxeFindings(page: Page, context: string) {
  // Axe reads computed colours. Scanning while the entry animations are still
  // running samples half-faded text — it reported sky-300 as #487a90 — and
  // fails contrast on colours the page never actually settles at. Wait for the
  // finite animations to stop; looping ones (pulses, the thinking star) never
  // finish and must not be waited on. Behind the loading screen nothing has
  // started to move yet, so the header must be there too.
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('header')!).opacity === '1' &&
      document.getAnimations().every((animation) => {
        const iterations = animation.effect?.getTiming().iterations ?? 1;
        return iterations === Infinity || animation.playState !== 'running';
      })
  );

  // Not addScriptTag: it takes the blame for any other script that the page's
  // own security policy stops at that moment.
  await page.evaluate(axeCore.source);
  const results = (await page.evaluate(async () => {
    const axe = (
      window as typeof window & {
        axe: {
          run: (
            context: Document,
            options: { runOnly: { type: 'tag'; values: string[] } }
          ) => Promise<unknown>;
        };
      }
    ).axe;

    return axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    });
  })) as AxeResults;
  const highImpactViolations = results.violations.filter(
    ({ impact }) => impact === 'serious' || impact === 'critical'
  );

  await test.info().attach(`axe-${context}.json`, {
    body: Buffer.from(JSON.stringify(results, null, 2)),
    contentType: 'application/json',
  });

  const summary = highImpactViolations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.help}\n${violation.nodes
          .map((node) => `  ${node.target.join(' ')}: ${node.failureSummary || node.html}`)
          .join('\n')}`
    )
    .join('\n\n');

  expect(
    highImpactViolations,
    summary || `No serious or critical Axe findings in ${context}`
  ).toEqual([]);
}

async function tabTo(page: Page, target: Locator, maximumTabs = 40) {
  for (let index = 0; index < maximumTabs; index += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }

  throw new Error(`Could not reach ${await target.getAttribute('aria-label')} with Tab`);
}

async function expectVisibleKeyboardFocus(target: Locator) {
  const focusStyle = await target.evaluate((element) => {
    const candidates: Element[] = [element];
    if (element.parentElement) candidates.push(element.parentElement);
    if (element.parentElement?.parentElement) candidates.push(element.parentElement.parentElement);

    return candidates.some((candidate) => {
      const style = getComputedStyle(candidate);
      const outlineIsVisible =
        style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0;
      const shadowIsVisible = style.boxShadow !== 'none';
      return outlineIsVisible || shadowIsVisible;
    });
  });

  expect(focusStyle, 'Keyboard focus should have a visible outline or focus ring').toBe(true);
}

async function submitChatQuestion(page: Page) {
  const chatInput = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await chatInput.fill(CHAT_QUESTION);
  await chatInput.press('Enter');
}

test.beforeEach(async ({ page }) => {
  await mockChatApi(page);
  await page.addInitScript(() => {
    window.localStorage.setItem('rockygpt_welcome_seen', 'true');
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What can I help with?' })).toBeVisible();
});

test('primary chat flow works entirely by keyboard and passes Axe', async ({ page }) => {
  await expectNoHighImpactAxeFindings(page, 'initial-chat');

  const chatInput = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await tabTo(page, chatInput);
  await expect(chatInput).toBeFocused();
  await expectVisibleKeyboardFocus(chatInput);

  await page.keyboard.type(CHAT_QUESTION);
  await page.keyboard.press('Enter');

  await expect(page.getByText(CHAT_QUESTION, { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText(CHAT_ANSWER, { exact: true })).toBeVisible();
  // Follow-ups sit in the conversation under the answer they follow, so they
  // cover nothing and stay put while a student types their own question.
  const followUp = page
    .getByRole('main')
    .getByRole('group', { name: 'Suggested follow-up questions' })
    .getByRole('button', { name: FOLLOW_UP_QUESTION });
  await expect(followUp).toBeVisible();
  await expectNoHighImpactAxeFindings(page, 'answered-chat');

  await chatInput.fill('I have another question');
  await expect(followUp).toBeVisible();
});

test('action menu and modal support Escape, focus trapping, and focus restoration', async ({
  page,
}) => {
  const actionMenuTrigger = page.getByRole('button', { name: 'Open campus actions menu' });
  await tabTo(page, actionMenuTrigger);
  await expect(actionMenuTrigger).toBeFocused();
  await expectVisibleKeyboardFocus(actionMenuTrigger);

  await actionMenuTrigger.press('Enter');
  const actionsMenu = page.getByRole('menu', { name: 'Campus actions' });
  await expect(actionsMenu).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Campus Guide & Tour' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(actionsMenu).toBeHidden();
  await expect(actionMenuTrigger).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(actionsMenu).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Campus Guide & Tour' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const printLocationsItem = page.getByRole('menuitem', { name: 'Print Locations' });
  await expect(printLocationsItem).toBeFocused();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog', { name: 'Campus printing locations' });
  await expect(dialog).toBeVisible();
  await expectNoHighImpactAxeFindings(page, 'print-locations-dialog');

  const focusable = dialog.locator(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  const firstFocusable = focusable.first();
  const lastFocusable = focusable.last();
  await expect(firstFocusable).toBeFocused();

  await firstFocusable.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(lastFocusable).toBeFocused();

  await lastFocusable.focus();
  await page.keyboard.press('Tab');
  await expect(firstFocusable).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(actionMenuTrigger).toBeFocused();
});

test('layout reflows at a 200% zoom-equivalent viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop reflow gate');

  // Browser zoom from 100% to 200% halves the available CSS-pixel viewport.
  // A 640px viewport therefore exercises the reflow of a 1280px desktop at 200%.
  await page.setViewportSize({ width: 640, height: 720 });
  await expect(page.getByRole('textbox', { name: `Message ${APP_NAME}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open campus actions menu' })).toBeVisible();

  const overflow = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    pageWidth: document.documentElement.scrollWidth,
  }));
  expect(overflow.pageWidth).toBeLessThanOrEqual(overflow.viewportWidth + 1);
  await expectNoHighImpactAxeFindings(page, '200-percent-zoom-reflow');
});

test('on a phone zoomed to 200% the emergency number and its button stay whole', async ({ page }) => {
  // Safari's page zoom makes an iPhone 195 points wide. The Safety button was pushed off the
  // screen there, and its window showed 201-684-6 (12-24).
  await page.setViewportSize({ width: 195, height: 332 });
  await submitChatQuestion(page);
  await expect(page.getByRole('main').getByText(CHAT_ANSWER)).toBeVisible();
  const safety = page.getByRole('button', { name: 'Campus safety' });
  await expect(safety).toBeInViewport({ ratio: 1 });
  await safety.click();
  for (const number of ['201-684-6666', '201-684-7432']) {
    const cut = await page
      .getByRole('dialog')
      .getByText(number, { exact: true })
      .evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(cut, number).toBeLessThanOrEqual(0);
  }
});

test('the answer grows with the letters that a person has set in the browser', async ({ page }) => {
  // It had a size of its own: everything else on the page grew, the answer stayed small (12-24).
  await submitChatQuestion(page);
  const answer = page.getByRole('main').getByText(CHAT_ANSWER);
  await expect(answer).toHaveCSS('font-size', '15px');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await expect(answer).toHaveCSS('font-size', '30px');
});

test('on a phone turned sideways an answer has two thirds of the screen', async ({ page }) => {
  // The two bars took 174 of 390 points.
  await page.setViewportSize({ width: 844, height: 390 });
  await submitChatQuestion(page);
  await expect(page.getByRole('main').getByText(CHAT_ANSWER)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Campus safety' })).toBeInViewport({ ratio: 1 });
  const top = await page.getByRole('banner').boundingBox();
  const bottom = await page.getByRole('region', { name: 'Ask a question' }).boundingBox();
  expect(bottom!.y - (top!.y + top!.height)).toBeGreaterThan(390 * 2 / 3);
});

test('a wide table keeps its words whole', async ({ page }) => {
  // 12-22: next to a long cell, "Graduation" stood in five lines: "Gr ad ua tio n".
  const longCell = 'Applications received later are not listed in the program. '.repeat(8);
  await page.unroute('**/api/chat');
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'wide-table-test',
        answer:
          '| Graduation Term | Application Deadline | Conferral of Degrees | Diploma |\n' +
          `| --- | --- | --- | --- |\n| Spring | April 1 | June 20 | Late July. ${longCell}|`,
        citations: [],
        uiActions: [],
        suggestedQuestions: [],
      }),
    })
  );
  await submitChatQuestion(page);
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  const linesOfFirstWord = await page
    .getByRole('columnheader', { name: 'Graduation Term' })
    .evaluate((cell) => {
      const word = document.createRange();
      word.setStart(cell.firstChild!, 0);
      word.setEnd(cell.firstChild!, 'Graduation'.length);
      return word.getClientRects().length;
    });
  expect(linesOfFirstWord).toBe(1);

  const { pageWidth, viewportWidth } = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    pageWidth: document.documentElement.scrollWidth,
  }));
  expect(pageWidth).toBeLessThanOrEqual(viewportWidth + 1);
});

test('a phone number is never cut in two', async ({ page }) => {
  // On a phone the emergency number stood in two lines: "201-" and "684-6666" (12-23).
  const numbers = ['201-684-6666', '(201) 684-7570', '1-800-601-7200'];
  await page.unroute('**/api/chat');
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'phone-number-test',
        // Some of the lines end in the middle of the number, however wide the screen is.
        answer: Array.from(
          { length: 24 },
          (_, length) => `${'word '.repeat(length)}${numbers[length % 3]}`
        ).join('\n\n'),
        citations: [],
        uiActions: [],
        suggestedQuestions: [],
      }),
    })
  );
  await submitChatQuestion(page);
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  const lines = await page
    .getByRole('link', { name: /^\S* ?\d{3}-\d{4}$/ })
    .evaluateAll((links) => links.map((link) => link.firstElementChild!.getClientRects().length));
  expect(lines).toEqual(Array(24).fill(1));
});

test('a long answer is shown from its start', async ({ page }) => {
  // 12-23: the chat followed an answer to its end. On a phone the first sentence, which is
  // the answer itself, was off the screen whenever the page's own words came below it.
  const directAnswer = 'Submit the online form of the Registrar to switch your major.';
  const answers = [
    `${directAnswer}\n\n${"The Registrar’s page says a lot more about it. ".repeat(150)}`,
    'You are welcome.',
  ];
  await page.unroute('**/api/chat');
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'long-answer-test',
        answer: answers.shift(),
        citations: [],
        uiActions: [],
        suggestedQuestions: [],
      }),
    })
  );
  const copyButtons = page.getByRole('button', { name: 'Copy answer' });
  const headerBottom = await page
    .getByRole('banner')
    .evaluate((header) => header.getBoundingClientRect().bottom);

  await submitChatQuestion(page);
  await expect(copyButtons).toHaveCount(1);
  await expect(page.getByRole('main').getByText(directAnswer)).toBeInViewport({ ratio: 1 });
  await expect(copyButtons.first()).not.toBeInViewport();
  const question = await page.getByText(CHAT_QUESTION).boundingBox();
  expect(question!.y).toBeGreaterThanOrEqual(headerBottom);

  // A short answer after it is shown whole, down to its buttons.
  await ask(page, 'thx');
  await expect(copyButtons).toHaveCount(2);
  await expect(page.getByRole('main').getByText('You are welcome.')).toBeInViewport({ ratio: 1 });
  await expect(copyButtons.nth(1)).toBeInViewport();
});

// Whether the server's own words reach the alert depends on the code, not the
// status. `SERVICE_UNAVAILABLE` is the generic one — it is what a planner
// failure and an unreachable dependency both land on, so its message is as
// likely to be internal detail as anything a student should read, and the
// client says something safe instead. The narrower codes are the ones the
// brain writes a `public_message` for, and those do reach the alert; the
// `DATASET_UNAVAILABLE` case below covers that half.
for (const failure of [
  {
    name: 'rate limit',
    status: 429,
    code: 'RATE_LIMITED',
    supportId: '799ba60b-b8c8-4456-a363-5f22d7cbeabf',
    said: 'Internal upstream detail',
    expectedCopy: /reached the chat limit/i,
    unexpectedCopy: 'Internal upstream detail',
    retryAfter: '2',
  },
  {
    name: 'temporary outage',
    status: 503,
    code: 'SERVICE_UNAVAILABLE',
    supportId: '72d93425-b4e4-444f-be32-21d4f9cdd526',
    said: 'Internal upstream detail',
    expectedCopy: /temporarily unavailable/i,
    unexpectedCopy: 'Internal upstream detail',
    retryAfter: undefined,
  },
  {
    name: 'campus data outage',
    status: 503,
    code: 'DATASET_UNAVAILABLE',
    supportId: 'f0e1d2c3-b4a5-4697-8899-aabbccddeeff',
    // Named the moment it is raised, and worded there for a student. Saying
    // "temporarily unavailable" over the top of it would describe a service
    // that is fine and hide which part actually is not.
    said: 'Rocky could not reach campus data just now.',
    expectedCopy: /could not reach campus data/i,
    unexpectedCopy: 'temporarily unavailable',
    retryAfter: undefined,
  },
] as const) {
  test(`chat ${failure.name} is understandable, supportable, and retryable`, async ({ page }) => {
    await page.unroute('**/api/chat');
    let attempts = 0;
    await page.route('**/api/chat', async (route) => {
      attempts += 1;
      if (attempts > 1) {
        await fulfillSuccessfulChat(route);
        return;
      }

      await route.fulfill({
        status: failure.status,
        contentType: 'application/json',
        headers: {
          'X-Request-Id': failure.supportId,
          ...(failure.retryAfter ? { 'Retry-After': failure.retryAfter } : {}),
        },
        body: JSON.stringify({
          requestId: failure.supportId,
          error: { code: failure.code, message: failure.said },
        }),
      });
    });

    await submitChatQuestion(page);
    const alert = page.getByRole('alert').filter({ hasText: failure.expectedCopy });
    await expect(alert).toContainText(failure.expectedCopy);
    await expect(alert).toContainText(`Support ID: ${failure.supportId}`);
    await expect(alert).not.toContainText(failure.unexpectedCopy);

    const retry = alert.getByRole('button', { name: /Try again/ });
    if (failure.retryAfter) {
      // A retry inside the limit would only be refused again, so the button
      // waits out Retry-After before it can be used.
      await expect(retry).toBeDisabled();
      await expect(retry).toBeEnabled({ timeout: 5_000 });
    }
    await retry.click();
    await expect(page.getByRole('main').getByText(CHAT_ANSWER, { exact: true })).toBeVisible();
    await expect(alert).toBeHidden();
    expect(attempts).toBe(2);
  });
}

test('a 503 that says nothing still explains itself', async ({ page }) => {
  // The client defers to `public_message` precisely because the brain writes
  // one. A 503 carrying no message is the case that proves deferring is not
  // the same as having nothing to say: the alert still has to read as English
  // rather than as an empty box.
  await page.unroute('**/api/chat');
  await page.route('**/api/chat', async (route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: { 'X-Request-Id': '0f1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9' },
      body: JSON.stringify({
        requestId: '0f1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9',
        error: { code: 'SERVICE_UNAVAILABLE' },
      }),
    });
  });

  await submitChatQuestion(page);
  const alert = page.getByRole('alert').filter({ hasText: /temporarily unavailable/i });
  await expect(alert).toContainText(/temporarily unavailable/i);
  await expect(alert).toContainText('Support ID: 0f1b2c3d-4e5f-6071-8293-a4b5c6d7e8f9');
});

test('network failure explains the connection problem and can be retried', async ({ page }) => {
  await page.unroute('**/api/chat');
  let attempts = 0;
  await page.route('**/api/chat', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.abort('failed');
      return;
    }
    await fulfillSuccessfulChat(route);
  });

  await submitChatQuestion(page);
  const alert = page.getByRole('alert').filter({ hasText: `couldn’t reach ${APP_NAME}` });
  await expect(alert).toContainText(`couldn’t reach ${APP_NAME}`);
  await expect(alert).toContainText(/connection/i);
  await expect(alert).not.toContainText(/failed to fetch|networkerror/i);

  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('main').getByText(CHAT_ANSWER, { exact: true })).toBeVisible();
  expect(attempts).toBe(2);
});
