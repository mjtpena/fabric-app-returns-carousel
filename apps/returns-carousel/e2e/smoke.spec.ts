import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

test('smoke: loads sorting turntable, receives a return on bench, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await openApp(page, '/', 'demo-admin');
  await expect(page.getByRole('heading', { name: 'The Sorting Turntable' })).toBeVisible();

  await openApp(page, '/bench', 'demo-admin');
  await expect(page.getByRole('heading', { name: 'Grading bench' })).toBeVisible();
  await page.getByRole('button', { name: 'Receive return' }).click();
  await page.getByLabel('RMA ref').fill('RMA-SMK1');
  await page.getByLabel('Item name').fill('Smoke Test Toy Train');
  await page.getByRole('button', { name: 'Add to carousel' }).click();
  await expect(page.getByText(/Received RMA-SMK1/i)).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});
