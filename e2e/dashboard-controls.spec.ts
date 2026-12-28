import { expect, test } from '#e2e/fixtures.ts';
import { openDashboard, openSettings, recentPullRequests } from '#e2e/pull-requests.ts';

test('refreshFetchesFreshDataFromTheSource', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const fetchesAfterLoad = data.fetches();

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect.poll(() => data.fetches()).toBeGreaterThan(fetchesAfterLoad);
});

test('workScheduleSettingsApplyAndSurviveAReload', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await expect(page.getByText(/working time:/)).toHaveCount(0);
  await openSettings(page);

  await page.getByRole('checkbox', { name: 'Measure in working time' }).check();
  await page.getByLabel('Start').fill('08:00');
  await page.getByRole('checkbox', { name: 'Sat' }).check();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole('checkbox', { name: 'Measure in working time' })).toBeChecked();
});
