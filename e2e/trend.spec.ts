import { expect, test } from './fixtures.js';
import { metricRow, monthlyPullRequests, openDashboard } from './pull-requests.js';

test('theHeroLeadsWithTheTrendAcrossThePeriods', async ({ page, data }) => {
  await data.setPullRequests(monthlyPullRequests([10, 12, 14, 16, 18, 20, 22, 24, 26, 28]));
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(page.locator('.hero .big')).toHaveText(/^↗ \d+% larger$/);
});
