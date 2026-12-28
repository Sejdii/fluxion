import { InMemoryGitHistorySource, type CommitActivity, type GitDashboard } from '@fluxion/git-history';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';

const app = { path: 'app', repository: { host: 'gitlab.com', owner: 'acme', name: 'app' } };

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

async function dashboardOver(history: InMemoryGitHistorySource) {
  const adapters = adaptersOver({
    gitHistory: history,
    repositories: locatorOf('/work', () => [app]),
    githubAccess: () => Promise.reject(new Error('gh was asked')),
  });
  return dashboardServer(await composeDashboard(adapters, {}), '/srv/web');
}

test('aDashboardJobAnswersTheLinesOfEveryPeriod', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 5, 2), commit('2026-04-14T10:00:00Z', 1, 4)]);
  const api = await dashboardOver(history);

  const response = await api.request('/api/git/jobs?period=monthly&since=2026-03-01&until=2026-04-30', {
    method: 'POST',
  });
  const body = (await response.json()) as GitDashboard;

  expect(response.status).toBe(200);
  const changed = body.metrics.find(({ id }) => id === 'linesChanged');
  expect(changed?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-03', 7],
    ['2026-04', 5],
  ]);
});

test('aDashboardJobAnswersTheTotalLinesOfARangeWithoutCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 5, 2)]);
  const api = await dashboardOver(history);

  const response = await api.request('/api/git/jobs?period=monthly&since=2026-04-01&until=2026-04-30', {
    method: 'POST',
  });
  const body = (await response.json()) as GitDashboard;

  expect(body.n).toBe(0);
  const total = body.metrics.find(({ id }) => id === 'totalLines');
  expect(total?.singleValue.values).toEqual({ total: 3, change: 0 });
});

test('listingTheRepositoriesReadsNoCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.defaultBranchCommits = () => Promise.reject(new Error('commits were read'));
  const api = await dashboardOver(history);

  const response = await api.request('/api/repositories');

  expect(response.status).toBe(200);
});

test('aDashboardJobLeavesOutTheValuesThatCannotBeCalculated', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-04-14T10:00:00Z', 1, 4)]);
  const api = await dashboardOver(history);

  const response = await api.request('/api/git/jobs?period=monthly&since=2026-03-01&until=2026-04-30', {
    method: 'POST',
  });
  const body = (await response.json()) as GitDashboard;

  const rowOfMarch = (id: string) => body.metrics.find((metric) => metric.id === id)?.rows[0]?.values;
  expect([rowOfMarch('revertRate'), rowOfMarch('totalLines')]).toStrictEqual([{}, {}]);
});

test('aDashboardJobLeavesOutThePercentAndTheSmoothedPeriodsThatHaveNoValue', async () => {
  const history = new InMemoryGitHistorySource();
  history.set(
    '/work/app',
    [5, 6, 7, 8, 9, 10, 11, 12].map((month) => commit(`2025-${String(month).padStart(2, '0')}-10T10:00:00Z`, month, 0)),
  );
  const api = await dashboardOver(history);

  const response = await api.request('/api/git/jobs?period=monthly&since=2025-01-01&until=2025-12-31', {
    method: 'POST',
  });
  const body = (await response.json()) as GitDashboard;

  const trendOf = (id: string) => body.metrics.find((metric) => metric.id === id)?.trend;
  expect(trendOf('linesChanged')).toMatchObject({ verdict: 'rising' });
  expect(trendOf('linesChanged')).not.toHaveProperty('percent');
  expect(trendOf('revertRate')?.smoothed.map(({ period }) => period)[0]).toBe('2025-04');
  expect(JSON.stringify(body.metrics.map(({ trend }) => trend))).not.toContain('null');
});
