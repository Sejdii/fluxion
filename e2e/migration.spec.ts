import { expect, test } from '@playwright/test';
import type { RepositoryRef } from '../packages/pull-requests/src/domain/index.js';
import { startInMemoryDashboard, type InMemoryDashboard } from './in-memory-dashboard.js';
import { metricRow, openDashboard, recentPullRequests } from './pull-requests.js';

const web: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const brandNew: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'api' };
const oldWeb: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

let dashboard: InMemoryDashboard;
let url: string;

test.beforeAll(async () => {
  const migration = {
    host: 'new.ghe.com',
    from: daysAgo(10),
    former: [{ host: 'old.example.com', until: daysAgo(20) }],
  };
  dashboard = await startInMemoryDashboard([web, brandNew], [migration]);
  dashboard.source.set(web, recentPullRequests([10, 20, 30, 40, 50]));
  dashboard.source.set(oldWeb, []);
  url = dashboard.url;
});

test.afterAll(async () => {
  await dashboard.close();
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

test('aRepositoryTreatedAsNewIsNamedInANotice', async ({ page }) => {
  await expect(page.getByRole('note')).toContainText('Treated as new, because not found on any former host: team/api');
});

test('theDistributionOfAPartialRangeIsMarkedPartial', async ({ page }) => {
  await expect(page.getByRole('figure', { name: 'Distribution of review waiting time' })).toContainText(
    'partial (migration)',
  );
});
