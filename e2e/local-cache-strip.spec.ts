import { expect, test, type Page } from '@playwright/test';
import type { RepositoryRef } from '@fluxion/pull-requests';
import { startInMemoryDashboard, type InMemoryDashboard } from '#e2e/in-memory-dashboard.ts';
import { recentPullRequests } from '#e2e/pull-requests.ts';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const ENDED_MONTHS_OF_THE_DEFAULT_VIEW = 11;

let dashboard: InMemoryDashboard;

test.beforeEach(async () => {
  dashboard = await startInMemoryDashboard([api]);
  dashboard.source.set(api, recentPullRequests([10, 20]));
});

test.afterEach(async () => {
  await dashboard.close();
});

function strip(page: Page) {
  return page.getByRole('status', { name: 'Local cache' });
}

test('savingTheRangeFillsTheLocalCacheAndShowsFullCoverage', async ({ page }) => {
  await page.goto(dashboard.url);
  await expect(page.getByRole('option').first()).toBeVisible();

  await strip(page).getByRole('button', { name: 'Save this range' }).click();

  await expect(strip(page)).toContainText('Loaded from local cache');
  await expect(strip(page).getByRole('button', { name: 'Save this range' })).toBeHidden();
  expect((await dashboard.localCache.usage()).map((usage) => usage.months)).toEqual([ENDED_MONTHS_OF_THE_DEFAULT_VIEW]);
});
