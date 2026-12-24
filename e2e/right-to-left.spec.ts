import { expect, test } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

test('an Arabic answer is read from right to left, and nothing in it is torn apart', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      json: {
        requestId: 'right-to-left-test',
        answer: 'المكتبة مفتوحة اليوم حتى الساعة 9 PM.\n\n- رقم الهاتف: (201) 684-7570.',
        citations: [],
      },
    })
  );
  await page.goto('/');
  const box = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await box.fill('هل المكتبة مفتوحة اليوم؟');
  await expect(box).toHaveCSS('direction', 'rtl');
  await box.press('Enter');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeVisible();

  /** Where these letters stand on the screen. */
  const place = (letters: string) =>
    page.evaluate((letters) => {
      const texts = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const at = texts.currentNode.textContent!.indexOf(letters);
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(texts.currentNode, at);
        range.setEnd(texts.currentNode, at + letters.length);
        const { left, right } = range.getBoundingClientRect();
        return { left, right };
      }
      throw new Error(`Not on the page: ${letters}`);
    }, letters);

  const time = await place('9 PM');
  expect(time.right - time.left).toBeLessThan(60);
  expect((await place('الساعة')).left).toBeGreaterThan(time.right);
  expect((await place('(201)')).right).toBeLessThan((await place('684-7570')).left);
});
