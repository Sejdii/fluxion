import { expect, test } from '#e2e/fixtures.ts';

test('pageShowsFluxion', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('Fluxion')).toBeVisible();
});
