import { expect, test } from './fixtures.ts';

test('pageShowsFluxion', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByText('Fluxion')).toBeVisible();
});
