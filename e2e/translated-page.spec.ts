import { expect, test, type Page } from 'playwright/test';
import { APP_NAME } from '../lib/app-name';

const ANSWER = [
  'The library is open until 9 PM today.',
  'You can borrow a laptop at the front desk. Call (201) 684-7570 for help, or ask a librarian.',
];

/**
 * Acts like the page translation of Chrome, as seen with Google's own script on 12-24: it reads
 * each new text, waits for its server, and then puts its text in a font tag in place of ours.
 */
async function askOnTranslatedPage(page: Page, lang: string) {
  await page.addInitScript(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      json: { requestId: 'translated-page-test', answer: ANSWER.join('\n\n'), citations: [] },
    })
  );
  await page.goto('/');
  const box = page.getByRole('textbox', { name: `Message ${APP_NAME}` });
  await box.fill('can i borrow a laptop');
  await page.evaluate((lang) => {
    const texts = (added: Node) => {
      const found: Text[] = [];
      const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
      do found.push(walker.currentNode as Text);
      while (walker.nextNode());
      return found.filter(
        (text) => text.data?.trim() && !text.parentElement?.closest('font, [translate="no"]')
      );
    };
    document.documentElement.lang = lang;
    new MutationObserver((changes) => {
      for (const text of changes.flatMap(({ addedNodes }) => [...addedNodes].flatMap(texts))) {
        const font = document.createElement('font');
        font.textContent = text.data;
        window.setTimeout(() => text.parentNode?.replaceChild(font, text), 150);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }, lang);
  await box.press('Enter');
}

test('a browser that translates the page gets whole sentences', async ({ page }) => {
  await askOnTranslatedPage(page, 'en');
  const sentences = page.getByRole('main').locator('p:has(font)');
  await expect(sentences).toHaveText(ANSWER);
});

test('on a page that Chrome translates, the answer comes at once', async ({ page }) => {
  await askOnTranslatedPage(page, 'es');
  const answer = page.getByRole('main').getByText(ANSWER[0]);
  await expect(answer).toBeVisible();
  await expect(page.getByRole('main').locator('p').last()).toHaveText(ANSWER[1], { timeout: 1 });
});
