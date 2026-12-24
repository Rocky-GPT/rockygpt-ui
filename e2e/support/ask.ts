import type { Page } from 'playwright/test';
import { APP_NAME } from '../../lib/app-name';

/**
 * Types a question and clicks Send once the box stands still. It glides in when the page starts, and
 * a click that begins before the glide and ends after it is lost. A person can't see the box before,
 * but a test is that fast: 1 in 100 failed that way (12-24).
 */
export async function ask(page: Page, question: string) {
  await page.getByRole('textbox', { name: `Message ${APP_NAME}` }).fill(question);
  await page
    .locator('.animate-hero-input')
    .evaluate((box) => Promise.all(box.getAnimations().map((animation) => animation.finished)));
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
}
