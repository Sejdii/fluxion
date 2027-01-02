import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import { InMemoryPullRequestSource, type Migration, type RepositoryRef } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { dashboardGroupResult } from '#test/module/dashboard-group-result.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn } from '#test/module/merged-pull-request.ts';

const checkouts = ['web', 'api'].map((name) => ({
  path: name,
  repository: { host: 'github.com', owner: 'acme', name },
}));

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

async function gitMetricsOfTwoRepositories() {
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [commit('2026-04-02T10:00:00Z'), commit('2026-04-03T10:00:00Z')]);
  gitHistory.set('/work/api', [commit('2026-04-04T10:00:00Z')]);
  const repositories = locatorOf('/work', () => checkouts);
  const query = 'period=monthly&since=2026-04-01&until=2026-04-30';

  const { metrics } = await dashboardGroupResult({ repositories, gitHistory }, 'git', query);
  return metrics;
}

test('theDashboardApiSplitsCommitsByRepository', async () => {
  const metrics = await gitMetricsOfTwoRepositories();

  expect(metrics.find(({ id }) => id === 'commits')).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ values: { total: 3 }, parts: [1, 2] }],
    singleValue: { values: { total: 3 }, parts: [1, 2] },
  });
});

const prsMergedOf = ({ metrics }: Awaited<ReturnType<typeof dashboardGroupResult>>) =>
  metrics.find(({ id }) => id === 'prsMerged');

test('theDashboardApiSplitsMergedPullRequestsByRepository', async () => {
  const pullRequests = new InMemoryPullRequestSource();
  const [webRepository, apiRepository] = checkouts.map(({ repository }) => repository);
  pullRequests.set(webRepository!, [mergedOn('2026-03-02', 1), mergedOn('2026-04-02', 2), mergedOn('2026-04-03', 3)]);
  pullRequests.set(apiRepository!, [mergedOn('2026-04-04', 4)]);
  const repositories = locatorOf('/work', () => checkouts);
  const query = 'period=monthly&since=2026-03-01&until=2026-04-30';

  const result = await dashboardGroupResult({ repositories, pullRequests }, 'pr', query);

  expect(prsMergedOf(result)).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [
      { values: { total: 1 }, parts: [0, 1] },
      { values: { total: 3 }, parts: [1, 2] },
    ],
    singleValue: { values: { total: 4 }, parts: [1, 3] },
  });
});

test('theDashboardApiCountsMigratedHistoryUnderTheCurrentRepository', async () => {
  const current: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
  const former: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'site' };
  const migration: Migration = {
    repository: current,
    from: '2026-03-10',
    former: [{ repository: former, until: '2026-03-07' }],
  };
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(former, [mergedOn('2026-03-05', 1)]);
  pullRequests.set(current, [mergedOn('2026-03-12', 2)]);
  const adapters = {
    pullRequests,
    repositories: locatorOf('/work', () => checkouts),
    readMigrations: () => Promise.resolve([migration]),
  };

  const result = await dashboardGroupResult(adapters, 'pr', 'period=monthly&since=2026-03-01&until=2026-03-31');

  expect(prsMergedOf(result)).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ values: { total: 2 }, parts: [0, 2] }],
    singleValue: { values: { total: 2 }, parts: [0, 2] },
  });
});

test.each(['linesChanged', 'totalLines'])('theDashboardApiSplits%sByRepository', async (metricId) => {
  const metrics = await gitMetricsOfTwoRepositories();

  expect(metrics.find(({ id }) => id === metricId)).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ values: { total: 3 }, parts: [1, 2] }],
    singleValue: { values: { total: 3 }, parts: [1, 2] },
  });
});
