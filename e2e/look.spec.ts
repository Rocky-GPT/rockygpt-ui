import { expect, test, type Page } from 'playwright/test';

// Pictures for one look at the site in other browsers. Never merge this file.
const ANSWER = `The library is open until 10 PM tonight, and until 5 PM on Saturday.

[Library Hours - Library || Ramapo College of New Jersey](https://www.ramapo.edu/library/hours/)  
**Fall 2026**  
Monday to Thursday 8:00 AM to 12:00 AM. Friday 8:00 AM to 10:00 PM. During the final exams the library stays open longer, and the first floor of the Learning Commons is open around the clock.

| Day | Opens | Closes |
| --- | --- | --- |
| Monday to Thursday | 8:00 AM | 12:00 AM |
| Friday | 8:00 AM | 10:00 PM |
| Saturday | 10:00 AM | 5:00 PM |
| Sunday | 12:00 PM | 12:00 AM |

[Circulation Desk](https://www.ramapo.edu/library/)  
Phone — (201) 684-7570  
E-mail — circulationdesk-with-a-long-name@ramapo.edu  
Building — Peter P. Mercer Learning Commons

- Bring your student ID to borrow a book.
- A laptop can be borrowed for four hours.
- Group rooms are booked online.`;
const box = (page: Page) => page.getByRole('textbox', { name: 'Message RockyGPT' });

test('pictures', async ({ page }, info) => {
  test.setTimeout(75_000);
  let number = 0;
  const shot = async (name: string, whole = false) => {
    await page.waitForTimeout(900);
    number += 1;
    // The network of my workroom refuses GitHub's file store, so the pictures go into the log.
    const picture = await page.screenshot({ type: 'jpeg', quality: 55, scale: 'css', fullPage: whole });
    const text = picture.toString('base64');
    const parts = Math.ceil(text.length / 6000);
    for (let i = 0; i < parts; i += 1) {
      console.log(
        `PIC ${info.project.name}-${String(number).padStart(2, '0')}-${name} ${i + 1}/${parts} ${text.slice(i * 6000, (i + 1) * 6000)}`
      );
    }
  };
  // The badge of `next dev` lies on top of the menu button.
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('nextjs-portal { display: none !important; }');
    document.adoptedStyleSheets = [sheet];
  });
  let mode = 'ok';
  await page.route('**/api/chat', (route) => {
    const text = route.request().postData() ?? '';
    if (text.includes('__mock')) return route.continue();
    if (mode === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'look',
        answer: ANSWER,
        citations: [
          { id: 'c1', title: 'Library Hours', url: 'https://www.ramapo.edu/library/hours/' },
          { id: 'c2', title: 'Circulation Desk', url: 'https://www.ramapo.edu/library/' },
        ],
        uiActions: [],
        suggestedQuestions: ['What are the weekend hours?', 'Can I borrow a laptop?'],
      }),
    });
  });

  await page.goto('/');
  await shot('first-visit');
  await page.evaluate(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What can I help with?' })).toBeVisible();
  await shot('start');
  await box(page).fill('is the library open');
  await shot('typed');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toHaveCount(1, { timeout: 20_000 });
  await shot('answer-beginning');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await shot('answer-end');
  await page.getByRole('button', { name: 'New chat' }).click();
  await box(page).fill('__mock_v4_safety_stream__');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  await shot('emergency-steps');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toHaveCount(1, { timeout: 20_000 });
  await shot('emergency-answer');

  await page.getByRole('button', { name: 'Open campus actions menu' }).click();
  await shot('menu');
  const items = await page.locator('#campus-actions-menu [role="menuitem"], #campus-actions-menu button').allInnerTexts();
  console.log('MENU', info.project.name, JSON.stringify(items));
  await page.keyboard.press('Escape');
  for (const [name, wanted] of [['print', /print/i], ['safety', /safety/i]] as const) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open campus actions menu' }).click();
    const item = page.locator('#campus-actions-menu').getByText(wanted).first();
    await item.click();
    await shot(name);
  }
  await page.goto('/about');
  await shot('about');
  await shot('about-whole', true);
  await page.goto('/privacy');
  await shot('privacy');
  await page.goto('/');
  mode = 'down';
  await box(page).fill('and on sunday?');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: /again/i }).first()).toBeVisible({ timeout: 20_000 });
  await shot('error');
  // What a phone with Safari has, and the site leans on.
  const has = await page.evaluate(() => ({
    dvh: CSS.supports('height', '100dvh'),
    blur: CSS.supports('backdrop-filter', 'blur(2px)') || CSS.supports('-webkit-backdrop-filter', 'blur(2px)'),
    interpolate: CSS.supports('interpolate-size', 'allow-keywords'),
    vibrate: 'vibrate' in navigator,
    clipboard: Boolean(navigator.clipboard),
    wide: document.documentElement.scrollWidth - window.innerWidth,
  }));
  console.log('HAS', info.project.name, JSON.stringify(has));
});
