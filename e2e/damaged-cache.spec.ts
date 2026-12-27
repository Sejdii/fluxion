import { expect, test, type Page } from '@playwright/test';
import type { DateRange } from '../packages/insight/src/domain/index.js';
import type { RepositoryRef } from '../packages/pull-requests/src/domain/index.js';
import { startInMemoryDashboard, type InMemoryDashboard } from './in-memory-dashboard.js';
import { recentPullRequests } from './pull-requests.js';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };

function lastMonth(): DateRange {
  const today = new Date();
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const last = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  return { since: first.toISOString().slice(0, 10), until: last.toISOString().slice(0, 10) };
}

let dashboard: InMemoryDashboard;

test.beforeEach(async () => {
  dashboard = await startInMemoryDashboard([api]);
  dashboard.source.set(api, recentPullRequests([10, 20]));
  dashboard.localCache.writeDamaged(api, lastMonth());
});

test.afterEach(async () => {
  await dashboard.close();
});

function damagedNotice(page: Page) {
  return page.getByRole('note', { name: 'Damaged cache files' });
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto(dashboard.url);
  await expect(page.getByRole('option').first()).toBeVisible();
}

test('aDamagedCachedMonthIsNamedInAWarningNotice', async ({ page }) => {
  await openDashboard(page);

  await expect(damagedNotice(page)).toContainText(
    `1 cached month of github.com/acme/api (${lastMonth().since.slice(0, 7)}) could not be read and was fetched ` +
      'again from GitHub. The file was replaced.',
  );
});

test('theDamagedEntriesNoticeCanBeDismissed', async ({ page }) => {
  await openDashboard(page);

  await damagedNotice(page).getByRole('button', { name: 'Dismiss' }).click();

  await expect(damagedNotice(page)).toBeHidden();
});

test('aReplacedDamagedMonthIsNotReportedAgainOnTheNextLoad', async ({ page }) => {
  await openDashboard(page);
  await expect(damagedNotice(page)).toBeVisible();

  await dashboard.refresh();
  await openDashboard(page);

  await expect(damagedNotice(page)).toBeHidden();
});
