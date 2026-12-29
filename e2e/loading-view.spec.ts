import { expect, test } from '#e2e/fixtures.ts';
import { holdRequests, metricRow, openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

const API = '**/api/pr/jobs?*';
const PROGRESS = /\d+ of \d+ months fetched/;

test('aLoadFasterThanTheDelayNeverShowsTheSkeleton', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const release = await holdRequests(page, API);

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByTestId('loading-layer')).toHaveCSS('opacity', '0');
  await release();
  await expect(page.getByTestId('loading-layer')).toHaveCount(0);
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('aSlowLoadShowsItsProgressUntilTheDataArrives', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = data.holdCurrentMonth();

  await page.goto('/');

  await expect(page.getByText(PROGRESS)).toBeVisible();
  release();
  await expect(metricRow(page, 'PR size')).toContainText('30');
  await expect(page.getByText(PROGRESS)).toHaveCount(0);
});
