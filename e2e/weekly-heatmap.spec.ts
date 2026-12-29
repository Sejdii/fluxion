import { expect, test } from '#e2e/fixtures.ts';
import { metricRow, openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

test('allTwentyFourHoursFitThePanelWithoutScrolling', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10]));

  await openDashboard(page);
  await metricRow(page, 'PRs merged').click();

  const grid = page.getByRole('figure', { name: 'Weekly heatmap' }).locator('.heatmap-grid');
  await expect(grid.locator('.heatmap-hour')).toHaveCount(24);
  expect(await grid.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});
