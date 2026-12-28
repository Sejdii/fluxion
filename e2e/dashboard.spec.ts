import { expect, test } from '#e2e/fixtures.ts';
import { metricRow, openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

test('selectingAMetricShowsItsDetailPane', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PR size');
  await expect(page.getByRole('option', { selected: true })).toHaveText(/PR size/);
});

test('atPhoneWidthTheCardsSitUnderTheChartAndNothingScrollsSideways', async ({ page, data }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  const chart = await page.locator('.chart').boundingBox();
  const card = await page.getByRole('option').first().boundingBox();
  expect(card?.y).toBeGreaterThan((chart?.y ?? 0) + (chart?.height ?? 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
