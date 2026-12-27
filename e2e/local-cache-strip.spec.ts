import { expect, test, type Page } from '@playwright/test';
import type { DateRange } from '../packages/insight/src/domain/index.js';
import type { RepositoryRef } from '../packages/pull-requests/src/domain/index.js';
import { startInMemoryDashboard, type InMemoryDashboard } from './in-memory-dashboard.js';
import { recentPullRequests } from './pull-requests.js';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const ENDED_MONTHS_OF_THE_DEFAULT_VIEW = 11;

function monthsAgo(count: number): DateRange {
  const today = new Date();
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - count, 1));
  const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - count + 1, 0));
  return { since: first.toISOString().slice(0, 10), until: last.toISOString().slice(0, 10) };
}

function endedMonthsOfTheDefaultView(): DateRange[] {
  return Array.from({ length: ENDED_MONTHS_OF_THE_DEFAULT_VIEW }, (_, index) => monthsAgo(index + 1));
}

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

async function openDashboard(page: Page): Promise<void> {
  await page.goto(dashboard.url);
  await expect(page.getByRole('option').first()).toBeVisible();
}

test('aViewWithNothingCachedSaysEverythingCameFromGitHub', async ({ page }) => {
  await openDashboard(page);

  await expect(strip(page)).toContainText(
    'Everything came from GitHub · save this range to open it instantly next time',
  );
});

test('aPartlyCachedViewCountsTheEndedMonthsFromTheLocalCache', async ({ page }) => {
  await dashboard.localCache.write(api, monthsAgo(1), []);

  await openDashboard(page);

  await expect(strip(page)).toContainText(
    `1/${ENDED_MONTHS_OF_THE_DEFAULT_VIEW} ended months from local cache, the rest from GitHub`,
  );
});

test('aFullyCachedViewSaysOnlyTheMonthInProgressCameFromGitHub', async ({ page }) => {
  await Promise.all(endedMonthsOfTheDefaultView().map((month) => dashboard.localCache.write(api, month, [])));

  await openDashboard(page);

  await expect(strip(page)).toContainText(
    `Loaded from local cache · only ${new Date().toISOString().slice(0, 7)} came from GitHub`,
  );
  await expect(strip(page).getByRole('button', { name: 'Save this range' })).toBeHidden();
});

test('savingTheRangeFillsTheLocalCacheAndShowsFullCoverage', async ({ page }) => {
  await openDashboard(page);

  await strip(page).getByRole('button', { name: 'Save this range' }).click();

  await expect(strip(page)).toContainText('Loaded from local cache');
  await expect(strip(page).getByRole('button', { name: 'Save this range' })).toBeHidden();
  expect((await dashboard.localCache.usage()).map((usage) => usage.months)).toEqual([ENDED_MONTHS_OF_THE_DEFAULT_VIEW]);
});

test('theStripShowsTheSizeOfTheLocalCacheOnDisk', async ({ page }) => {
  await openDashboard(page);

  await expect(strip(page)).toContainText('0 KB on disk');
});

test('turningAutoSaveOnStoresTheSettingAndWritesTheMonthsAlreadyFetched', async ({ page }) => {
  await openDashboard(page);

  await strip(page).getByText('Auto-save').click();

  await expect(strip(page).getByRole('switch', { name: 'Auto-save' })).toBeChecked();
  await expect(strip(page)).toContainText('Loaded from local cache');
  await expect.poll(() => dashboard.autoSave.isOn()).toBe(true);
  await expect
    .poll(async () => (await dashboard.localCache.usage()).map((usage) => usage.months))
    .toEqual([ENDED_MONTHS_OF_THE_DEFAULT_VIEW]);
});

test('theAutoSaveSwitchShowsTheSettingSharedWithTheCli', async ({ page }) => {
  await dashboard.autoSave.turn(true);

  await openDashboard(page);

  await expect(strip(page).getByRole('switch', { name: 'Auto-save' })).toBeChecked();
});
