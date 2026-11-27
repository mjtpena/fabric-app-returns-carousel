/**
 * Capture the 6 high-signal screenshots for Returns Carousel.
 * Run: SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 */
import { test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ENABLED = Boolean(process.env.SCREENSHOTS);

test.describe('Returns Carousel redesign screenshots', () => {
  test('desktop-light-stage', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'desktop', 'desktop screenshot only');
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'docs/redesign/desktop-light-stage.png' });
  });

  test('desktop-dark-stage', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'desktop', 'desktop screenshot only');
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page, '/', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'docs/redesign/desktop-dark-stage.png' });
  });

  test('desktop-lens', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'desktop', 'desktop screenshot only');
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Age' }).click();
    await page.getByRole('button', { name: /aged parcels past 14 days/i }).click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-lens.png' });
  });

  test('desktop-tool', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'desktop', 'desktop screenshot only');
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/bench', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/redesign/desktop-tool.png' });
  });

  test('phone-light-stage', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'phone', 'phone screenshot only');
    await page.emulateMedia({ colorScheme: 'light' });
    await openApp(page, '/', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'docs/redesign/phone-light-stage.png' });
  });

  test('phone-dark-stage', async ({ page }, info) => {
    test.skip(!ENABLED || info.project.name !== 'phone', 'phone screenshot only');
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page, '/', 'demo-admin');
    await page.getByTestId('demo-banner').getByRole('button').first().click().catch(() => undefined);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'docs/redesign/phone-dark-stage.png' });
  });
});
