import { expect, test } from '@playwright/test';
import { startInMemoryDashboard, type InMemoryDashboard } from '../packages/cli/src/index.js';
import { InMemoryRepositoryFinder, type RepositoryRef } from '../packages/core/src/index.js';
import { metricRow, openDashboard, recentPullRequests } from './pull-requests.js';

const web: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const brandNew: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'api' };
const oldWeb: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

let dashboard: InMemoryDashboard;
let url: string;
let close: () => Promise<void>;

test.beforeAll(async () => {
  const migration = { host: 'new.ghe.com', from: daysAgo(10), former: [{ host: 'old.example.com', until: daysAgo(20) }] };
  dashboard = startInMemoryDashboard(new InMemoryRepositoryFinder(web, brandNew), () => new Date(), [migration]);
  dashboard.source.set(web, recentPullRequests([10, 20, 30, 40, 50]));
    dashboard.source.set(oldWeb, []);
  ({ url, close } = await dashboard.server);
});

test.afterAll(async () => {
  await close();
});

test.use({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires object destructuring for fixture dependencies
  baseURL: async ({}, use) => use(url),
});

test.beforeEach(async ({ page }) => {
  await openDashboard(page);
});

test('valuesAffectedByTheGapAreMarkedPartial', async ({ page }) => {
  await expect(metricRow(page, 'PRs merged')).toContainText('partial (migration)');
});

test('theChangeOfPrsMergedIsHiddenWithItsReason', async ({ page }) => {
  await metricRow(page, 'PRs merged').click();

  await expect(page.getByRole('button', { name: /^No comparison: the ranges include migration gap days/ })).toBeVisible();
});

test('aRepositoryTreatedAsNewIsNamedInANotice', async ({ page }) => {
  await expect(page.getByRole('note')).toContainText('Treated as new, because not found on any former host: team/api');
});
