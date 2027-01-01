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

  await page.getByRole('button', { name: 'Edit work schedule' }).click();
  const dialog = page.getByRole('dialog', { name: 'Work schedule' });
  await dialog.getByRole('checkbox', { name: 'Use a work schedule' }).check();
  await dialog.getByLabel('Start', { exact: true }).fill('08:00');
  await dialog.getByRole('button', { name: 'Saturday' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole('region', { name: 'Settings' })).toContainText('Mon–Sat 08:00–17:00');
});
