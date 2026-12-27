import { expect, test, type Page } from '@playwright/test';
import type { DateRange } from '../packages/insight/src/domain/index.js';
import type { RepositoryRef } from '../packages/pull-requests/src/domain/index.js';
import { startInMemoryDashboard, type InMemoryDashboard } from './in-memory-dashboard.js';
import { recentPullRequests } from './pull-requests.js';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };

function monthsAgo(count: number): DateRange {
  const today = new Date();
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - count, 1));
  const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - count + 1, 0));
  return { since: first.toISOString().slice(0, 10), until: last.toISOString().slice(0, 10) };
}

let dashboard: InMemoryDashboard;

test.beforeEach(async () => {
  dashboard = await startInMemoryDashboard([api, app]);
  dashboard.source.set(api, recentPullRequests([10, 20]));
  dashboard.source.set(app, recentPullRequests([5]));
  await dashboard.localCache.write(api, monthsAgo(1), []);
  await dashboard.localCache.write(api, monthsAgo(2), []);
  await dashboard.localCache.write(app, monthsAgo(1), []);
});

test.afterEach(async () => {
  await dashboard.close();
});

function drawer(page: Page) {
  return page.getByRole('dialog', { name: 'Local cache storage' });
}

async function openDrawer(page: Page): Promise<void> {
  await page.goto(dashboard.url);
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.getByRole('button', { name: 'Storage' }).click();
  await expect(drawer(page)).toBeVisible();
}

test('theDrawerShowsTheTotalAndOneSectionPerRepository', async ({ page }) => {
  await openDrawer(page);

  await expect(drawer(page)).toContainText('3 months in 2 repositories');
  await expect(drawer(page).getByRole('region', { name: 'github.com/acme/api' })).toContainText('2 mo');
  await expect(drawer(page).getByRole('region', { name: 'github.com/acme/app' })).toContainText('1 mo');
});

test('theCloseButtonClosesTheDrawer', async ({ page }) => {
  await openDrawer(page);

  await drawer(page).getByRole('button', { name: 'Close' }).click();

  await expect(drawer(page)).toBeHidden();
});

test('escapeClosesTheDrawer', async ({ page }) => {
  await openDrawer(page);

  await page.keyboard.press('Escape');

  await expect(drawer(page)).toBeHidden();
});

test('aClickOnTheScrimClosesTheDrawer', async ({ page }) => {
  await openDrawer(page);

  await page.getByTestId('scrim').click({ position: { x: 5, y: 5 } });

  await expect(drawer(page)).toBeHidden();
});

test('deletingOneRepositoryRemovesItFromTheDrawerTheStripAndTheLocalCache', async ({ page }) => {
  await openDrawer(page);

  await drawer(page).getByRole('button', { name: 'Delete github.com/acme/api' }).click();

  await expect(drawer(page)).toContainText('1 month in 1 repository');
  await expect(drawer(page).getByRole('region', { name: 'github.com/acme/api' })).toBeHidden();
  expect((await dashboard.localCache.usage()).map((usage) => usage.repository.name)).toEqual(['app']);
  await drawer(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('status', { name: 'Local cache' })).toContainText('1 KB on disk');
});

test('cancellingDeleteAllKeepsEverything', async ({ page }) => {
  await openDrawer(page);

  await drawer(page).getByRole('button', { name: 'Delete all…' }).click();
  await expect(drawer(page)).toContainText('Migration exports are kept.');
  await drawer(page).getByRole('button', { name: 'Cancel' }).click();

  await expect(drawer(page).getByRole('button', { name: 'Delete all…' })).toBeVisible();
  expect(await dashboard.localCache.usage()).toHaveLength(2);
});

test('deleteAllEmptiesTheLocalCache', async ({ page }) => {
  await openDrawer(page);

  await drawer(page).getByRole('button', { name: 'Delete all…' }).click();
  await drawer(page).getByRole('button', { name: 'Delete all', exact: true }).click();

  await expect(drawer(page)).toContainText('Nothing cached yet. Turn on auto-save or save a range.');
  expect(await dashboard.localCache.usage()).toEqual([]);
});
