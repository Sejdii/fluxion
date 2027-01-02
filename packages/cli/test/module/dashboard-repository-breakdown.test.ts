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

const names = Array.from({ length: 9 }, (_, index) => `repo${index + 1}`);
const manyCheckouts = names.map((name) => ({ path: name, repository: { host: 'github.com', owner: 'acme', name } }));

const ITEMS_IN_APRIL = [1, 3, 3, 3, 3, 3, 3, 3, 3];
const ITEMS_IN_MAY = [9, 9, 2, 2, 2, 2, 2, 1, 1];

const daysOf = (month: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);

const daysWith = (index: number) => [
  ...daysOf('2026-04', ITEMS_IN_APRIL[index]!),
  ...daysOf('2026-05', ITEMS_IN_MAY[index]!),
];

function manyRepositories(group: 'pr' | 'git') {
  const repositories = locatorOf('/work', () => [...manyCheckouts].reverse());
  if (group === 'git') {
    const gitHistory = new InMemoryGitHistorySource();
    names.forEach((name, index) => {
      gitHistory.set(
        `/work/${name}`,
        daysWith(index).map((day) => commit(`${day}T10:00:00Z`)),
      );
    });
    return { repositories, gitHistory };
  }
  const pullRequests = new InMemoryPullRequestSource();
  manyCheckouts.forEach(({ repository }, index) => {
    pullRequests.set(
      repository,
      daysWith(index).map((day, number) => mergedOn(day, number + 1)),
    );
  });
  return { repositories, pullRequests };
}

async function breakdownsOf(group: 'pr' | 'git', since: string, until: string) {
  const query = `period=monthly&since=${since}&until=${until}`;
  const { metrics } = await dashboardGroupResult(manyRepositories(group), group, query);
  return metrics.flatMap(({ breakdown }) => (breakdown ? [breakdown] : []));
}

const allNine = names.map((name) => `acme/${name}`);

test.each(['pr', 'git'] as const)(
  'theDashboardApiPutsTheRepositoriesRankedBelowTheFirstSevenInOtherInThe%sGroup',
  async (group) => {
    const breakdowns = await breakdownsOf(group, '2026-04-01', '2026-04-30');

    expect(breakdowns.length).toBeGreaterThan(0);
    const grouped = { repositories: allNine, other: ['acme/repo1', 'acme/repo9'] };
    expect(breakdowns).toEqual(breakdowns.map(() => grouped));
  },
);

test.each(['pr', 'git'] as const)(
  'theDashboardApiRanksTheRepositoriesAgainForAnotherRangeInThe%sGroup',
  async (group) => {
    const breakdowns = await breakdownsOf(group, '2026-05-01', '2026-05-31');

    expect(breakdowns[0]?.other).toEqual(['acme/repo8', 'acme/repo9']);
  },
);

test('theDashboardApiBreaksTiesInTheRankingAlphabetically', async () => {
  const breakdowns = await breakdownsOf('git', '2026-03-01', '2026-03-31');

  expect(breakdowns[0]?.other).toEqual(['acme/repo8', 'acme/repo9']);
});

test('theDashboardApiStillReturnsTheValuesOfTheRepositoriesInOther', async () => {
  const { metrics } = await dashboardGroupResult(
    manyRepositories('git'),
    'git',
    'period=monthly&since=2026-04-01&until=2026-04-30',
  );

  expect(metrics.find(({ id }) => id === 'commits')?.singleValue.parts).toEqual(ITEMS_IN_APRIL);
});
