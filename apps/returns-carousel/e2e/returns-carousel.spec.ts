import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

test('AC4: chute bin totals equal recovery ledger totals and list view totals', async ({ page }) => {
  await openApp(page, '/?nowebgl=1', 'demo-admin');
  await expect(page.getByTestId('turntable-svg')).toBeVisible();

  // Capture the 4 chute totals on the turntable
  const chuteBins = ['restock', 'refurbish', 'salvage', 'scrap'] as const;
  const chuteCounts: Record<string, string> = {};
  const chuteRecovered: Record<string, string> = {};
  for (const b of chuteBins) {
    chuteCounts[b] = ((await page.getByTestId(`chute-count-${b}`).textContent()) ?? '').trim();
    chuteRecovered[b] = ((await page.getByTestId(`chute-recovered-${b}`).textContent()) ?? '').trim();
  }

  // Switch to List view and verify identical bin values
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByTestId('carousel-list')).toBeVisible();
  for (const b of chuteBins) {
    await expect(page.getByTestId(`list-bin-${b}`)).toContainText(chuteRecovered[b]);
  }

  // Navigate to Recovery ledger and verify identical counts and recovered dollars
  await openApp(page, '/ledger', 'demo-admin');
  for (const b of chuteBins) {
    await expect(page.getByTestId(`ledger-count-${b}`)).toHaveText(chuteCounts[b]);
    await expect(page.getByTestId(`ledger-recovered-${b}`)).toHaveText(chuteRecovered[b]);
  }
});

test('centrepiece: lens switch, Today focus, and bench safety rule for opened food-gift', async ({ page }, info) => {
  await openApp(page, '/?nowebgl=1', 'demo-admin');
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Age' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Age' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /aged parcels past 14 days/i }).click();
  await expect(page.getByRole('button', { name: /Sweep to/i })).toBeVisible();

  // Check opened food-gift hamper on Bench shows Hard safety rules blocking restock & donate
  await openApp(page, '/bench', 'demo-admin');
  const select = page.getByLabel('Select parcel on belt');
  const foodOption = await select.locator('option', { hasText: 'RMA-4002' }).getAttribute('value');
  if (foodOption) {
    await select.selectOption(foodOption);
    await expect(page.getByText(/Hard safety rules applied first/i)).toBeVisible();
    await expect(page.getByText(/Opened food-gift is never restocked/i)).toBeVisible();
  }
});

test('AC3 UI: write-off over $150 shows Grader cannot self-approve for grader and Approve button for separate manager', async ({ page }) => {
  // Grader who graded the write-offs sees separation-of-duties block
  await openApp(page, '/approvals', 'demo-grader-1');
  await expect(page.getByText(/Grader cannot self-approve/i).first()).toBeVisible();

  // Separate manager (demo-admin) can approve
  await openApp(page, '/approvals', 'demo-admin');
  await page.getByRole('button', { name: 'Approve write-off' }).first().click();
  await expect(page.getByText(/Approved write-off for RMA-/i)).toBeVisible();
});
