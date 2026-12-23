import { expect, test } from 'playwright/test';

test.skip(
  Boolean(process.env.PLAYWRIGHT_BASE_URL),
  'these tests require the local deterministic brain stub'
);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('rockygpt_welcome_seen', 'true');
  });
});

test('safety guidance shows while the answer is pending, and only once after it', async ({ page }) => {
  // 09-29: the call-911 block waited for retrieval, drafting and review (29 s on Q30).
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('__mock_safety_stream__');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();

  const notice = page.getByRole('region', { name: 'Emergency steps' });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('link', { name: /Public Safety/ }).first()).toHaveAttribute(
    'href',
    'https://www.ramapo.edu/publicsafety/'
  );
  // Verified text is never labelled a draft, even once a draft preview shows.
  await expect(page.getByText('Draft · not verified')).toBeVisible();
  await expect(notice).not.toContainText('Draft · not verified');

  await expect(page.getByRole('main').getByText('Stay with them until help arrives.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await expect(notice).toHaveCount(0);
  const text = await page.locator('main').innerText();
  expect(text.split('call 911').length - 1).toBe(1);
});

test('the steps of v4 show at once and stay when the answer comes', async ({ page }) => {
  // 12-23: v4 sends them as its first text, and the page threw that away. "where is the narcan"
  // showed "Fetching campus data…" until the whole answer was there.
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('__mock_v4_safety_stream__');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Emergency steps' }).getByText('call 911.', { exact: false })
  ).toBeVisible({ timeout: 1_500 });
  await expect(page.getByText('Fetching campus data…')).toBeVisible();

  // Typed anew, the steps would be gone for a moment.
  const gone = page.evaluate(() => new Promise<boolean>((resolve) => {
    const look = () => {
      const text = document.querySelector('main')?.textContent ?? '';
      if (!text.includes('call 911.')) resolve(true);
      else if (text.includes('lobby of Laurel Hall.')) resolve(false);
      else requestAnimationFrame(look);
    };
    look();
  }));
  expect(await gone).toBe(false);
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();
  await expect(page.getByRole('main').getByText('call 911.', { exact: false })).toHaveCount(1);
});

test('a broken connection keeps the emergency steps', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('__mock_v4_safety_broken__');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  const failure = page.getByRole('alert').filter({ hasText: 'The connection ended' });
  await expect(failure).toContainText('Ramapo Public Safety (24/7 Emergency): 201-684-6666');
});

test('the emergency steps stay on the screen when a long answer comes below them', async ({ page }) => {
  // 12-23: the chat followed the answer to its end, and on a phone "Call 911" was gone.
  const steps = '**Call 911 right now** and tell them where you are and what happened.';
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'long-safety-test',
        answer: `${steps}\n\n${'The boxes with naloxone hang in the residence halls. '.repeat(120)}`,
        citations: [],
        uiActions: [],
        suggestedQuestions: [],
      }),
    })
  );
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('my friend took pills, wheres narcan');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Copy answer' })).toHaveCount(1);
  await expect(page.getByRole('main').getByText('Call 911 right now')).toBeInViewport({ ratio: 1 });
});

test('stopping the reveal keeps the whole checked answer and its sources', async ({ page }) => {
  // 09-29: Stop during the reveal kept a fragment without sources or support
  // ID, and the next question replayed it as a whole answer.
  const answer =
    'The next shuttle leaves at 7:00 AM. ' +
    'It stops at the Ramsey Route 17 train station and Interstate Plaza. '.repeat(40) +
    'Correction: the last bus tonight leaves at 10:00 PM.';
  const bodies: unknown[] = [];
  await page.route('**/api/chat', async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'reveal-stop-test',
        answer: bodies.length === 1 ? answer : 'Second answer.',
        citations: [
          { title: 'Transportation Services', url: 'https://www.ramapo.edu/about/transportation-services/' },
        ],
        uiActions: [],
        suggestedQuestions: [],
      }),
    });
  });

  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('When is the next shuttle?');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('main').getByText('The next shuttle leaves at 7:00 AM.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Stop response' }).click();

  await expect(page.getByRole('main').getByText('Correction: the last bus tonight leaves at 10:00 PM.', { exact: false }))
    .toBeVisible();
  await expect(page.getByTestId('answer-sources').getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('And tomorrow?');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('main').getByText('Second answer.')).toBeVisible();
  expect(bodies[1]).toEqual({
    messages: [
      { role: 'user', content: 'When is the next shuttle?' },
      { role: 'assistant', content: answer },
      { role: 'user', content: 'And tomorrow?' },
    ],
  });
});

test('stopping before the answer keeps the safety guidance already shown', async ({ page }) => {
  // 09-29: Stop removed the empty reply and the call-911 block with it.
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('__mock_safety_stream__');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Emergency steps' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop response' }).click();

  await expect(page.getByRole('region', { name: 'Emergency steps' })).toHaveCount(0);
  await expect(page.getByRole('main').getByText('If you or someone else is in danger, call 911.', { exact: false }))
    .toBeVisible();
  await expect(page.getByTestId('answer-sources').getByRole('link', { name: /Public Safety/ }))
    .toHaveAttribute('href', 'https://www.ramapo.edu/publicsafety/');
  await expect(page.getByRole('main').getByText('Stay with them until help arrives.')).toHaveCount(0);
});

test('after Stop the chat goes on, and no two questions follow each other', async ({ page }) => {
  // 12-22: Stop before the answer left the question alone in the chat. The Brain refuses two
  // questions in a row with 422, so every later question of that chat failed.
  const bodies: { messages: { role: string; content: string }[] }[] = [];
  await page.route('**/api/chat', async (route) => {
    bodies.push(route.request().postDataJSON());
    if (bodies.length === 1) return; // The first answer never comes.
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'stopped-chat-test', answer: 'Second answer.', citations: [], uiActions: [], suggestedQuestions: [],
      }),
    });
  });

  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('When is the next shuttle?');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect.poll(() => bodies.length).toBe(1);
  await page.getByRole('button', { name: 'Stop response' }).click();

  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('And tomorrow?');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('main').getByText('Second answer.')).toBeVisible();
  expect(bodies[1].messages.map((message) => message.role)).toEqual(['user', 'assistant', 'user']);
});
