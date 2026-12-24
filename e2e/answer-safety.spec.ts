import { expect, test } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

/**
 * An answer is text that an AI wrote or copied. Whatever stands in it, the page
 * must not load or run anything by itself. The college's computer office checks
 * this before it lets students use an app (12-23).
 */
const CODES = [
  'The library is open.',
  '![a cat](https://foreign.example/cat.png)',
  '![a dog](//foreign.example/dog.png "a title")',
  '<img src="https://foreign.example/html.png" onerror="window.tricked = true">',
  '<script>window.tricked = true</script>',
  '<iframe src="https://foreign.example/"></iframe>',
  '[click me](javascript:window.tricked=true)',
  '[Library hours](https://www.ramapo.edu/library/library-hours/)',
  'Public Safety: 201-684-6666, public.safety@ramapo.edu',
  'Help lines: 1-800-601-7200 and (201) 487-2227. Your ID 2012345678 is no phone number.',
].join('\n\n');

test('an answer loads no picture, frame or script', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname.endsWith('.example')) foreign.push(request.url());
  });
  await page.addInitScript(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'answer-safety-test',
        answer: CODES,
        citations: [],
        uiActions: [],
        suggestedQuestions: [],
      }),
    })
  );
  await page.goto('/');
  const messageBox = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await messageBox.fill('when is the library open');
  await messageBox.press('Enter');

  const chat = page.getByRole('main');
  // Links to a page, a phone and a mailbox work as before.
  await expect(chat.getByRole('link', { name: 'Library hours' })).toHaveAttribute(
    'href',
    'https://www.ramapo.edu/library/library-hours/'
  );
  await expect(chat.getByRole('link', { name: '201-684-6666' })).toHaveAttribute(
    'href',
    'tel:2016846666'
  );
  await expect(chat.getByRole('link', { name: '1-800-601-7200' })).toHaveAttribute(
    'href',
    'tel:18006017200'
  );
  await expect(chat.getByRole('link', { name: '(201) 487-2227' })).toHaveAttribute(
    'href',
    'tel:2014872227'
  );
  await expect(chat.getByRole('link', { name: '2012345678' })).toHaveCount(0);
  await expect(chat.getByRole('link', { name: 'public.safety@ramapo.edu' })).toHaveAttribute(
    'href',
    'mailto:public.safety@ramapo.edu'
  );
  // The words of a picture stay, so nothing of the answer gets lost.
  await expect(chat.getByText('a cat')).toBeVisible();
  await expect(chat.getByText('a dog')).toBeVisible();
  await expect(chat.getByText('click me')).toBeVisible();
  await expect(chat.getByRole('link', { name: 'click me' })).toHaveCount(0);
  await expect(chat.locator('img, iframe, script, object, embed')).toHaveCount(0);
  expect(foreign).toEqual([]);
  expect(await page.evaluate(() => 'tricked' in window)).toBe(false);
});

test('the site can ask for no camera, microphone or place and opens no other page inside', async ({
  request,
}) => {
  const headers = (await request.get('/')).headers();
  expect(headers['permissions-policy']).toBe(
    'camera=(), geolocation=(), microphone=(), payment=(), usb=()'
  );
  expect(headers['content-security-policy']).toContain("frame-src 'none'");
  expect(headers['content-security-policy']).toContain("object-src 'none'");
});
