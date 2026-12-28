import { expect, test } from '#e2e/fixtures.ts';
import { openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
}

test('sprintIsSetFromThePickerAndEditedFromTheSamePlace', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: 'Sprint' }).click();
  await expect(page.getByLabel('Sprint start')).toBeVisible();
  await expect(page.getByRole('option')).toHaveCount(0);

  await page.getByLabel('Sprint start').fill(daysAgo(13));
  await page.getByLabel('Sprint end').fill(daysAgo(0));
  await page.getByRole('button', { name: 'Save sprint' }).click();
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.getByText('repeats every 14 days')).toBeVisible();

  await page.getByRole('button', { name: 'Edit sprint' }).click();
  await page.getByLabel('Sprint end').fill(daysAgo(14));
  await expect(page.getByRole('alert')).toHaveText('The sprint end is before its start');
  await expect(page.getByRole('button', { name: 'Save sprint' })).toBeDisabled();
  await page.getByLabel('Sprint end').fill(daysAgo(7));
  await page.getByRole('button', { name: 'Save sprint' }).click();
  await expect(page.getByText('repeats every 7 days')).toBeVisible();
  await expect(page.getByRole('option').first()).toBeVisible();
});
