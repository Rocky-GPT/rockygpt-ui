import { expect, test } from 'playwright/test';

test('a Social Security number stays on the device', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('rockygpt_welcome_seen', 'true'));
  const bodies: string[] = [];
  page.on('request', (request) => bodies.push(`${request.url()} ${request.postData() ?? ''}`));

  await page.goto('/');
  await page.getByRole('textbox', { name: 'Message RockyGPT' }).fill('my ssn is 123-45-6789 am i registered');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();

  await expect.poll(() => bodies.filter((body) => body.includes('am i registered')).length).toBe(1);
  expect(bodies.filter((body) => body.includes('123-45-6789'))).toEqual([]);
});
