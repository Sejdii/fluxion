import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  Account,
  deletedAccount,
  type Actor,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { UsageError } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

function mergedAt(timestamp: string, number = 1): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: timestamp,
    additions: 1,
    deletions: 1,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function request(overrides: Partial<MetricRequest> = {}): MetricRequest {
  return {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    since: '2026-01-01',
    until: '2026-03-20',
    ...overrides,
  };
}

function portsWith(...pullRequests: PullRequestActivity[]) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  return {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
}

const ann = new Account('ann', false);
const bob = new Account('bob', false);
const robot = new Account('robot', true);

function commentedBy(actor: Actor, number: number, merged: string) {
  return {
    ...mergedAt(merged, number),
    comments: [{ actor, at: new Date(Date.parse(merged) - 3600_000).toISOString() }],
  };
}

function commentedShare(...pullRequests: PullRequestActivity[]) {
  return queryMetric(
    portsWith(...pullRequests),
    request({ metric: 'commentedPrs', statistic: 'share', since: '2026-02-01', until: '2026-02-28' }),
    now,
  );
}

test('commentedPrsIsTheShareOfMergedPrsWithAHumanResponse', async () => {
  const result = await commentedShare(
    commentedBy(bob, 1, '2026-02-10T10:00:00Z'),
    mergedAt('2026-02-11T10:00:00Z', 2),
    mergedAt('2026-02-12T10:00:00Z', 3),
    mergedAt('2026-02-13T10:00:00Z', 4),
  );

  expect(result.unit).toBe('share');
  expect(result.rows).toEqual([{ period: '2026-02', n: 4, value: 25, lowSample: true }]);
});

test('authorOnlyAndBotOnlyPrsAreNotCommented', async () => {
  const result = await commentedShare(
    commentedBy(ann, 1, '2026-02-10T10:00:00Z'),
    commentedBy(robot, 2, '2026-02-11T10:00:00Z'),
    commentedBy(bob, 3, '2026-02-12T10:00:00Z'),
  );

  expect(result.rows[0]?.value).toBe(33.3);
});

test('aDeletedAccountReviewerCountsAsHuman', async () => {
  const result = await commentedShare(commentedBy(deletedAccount, 1, '2026-02-10T10:00:00Z'));

  expect(result.rows[0]?.value).toBe(100);
});

test('aPeriodWithoutMergedPrsHasNoShare', async () => {
  const result = await queryMetric(
    portsWith(commentedBy(bob, 1, '2026-01-10T10:00:00Z')),
    request({ metric: 'commentedPrs', statistic: 'share', since: '2026-01-01', until: '2026-02-28' }),
    now,
  );

  expect(result.rows.map(({ period, n, value }) => ({ period, n, value }))).toEqual([
    { period: '2026-01', n: 1, value: 100 },
    { period: '2026-02', n: 0 },
  ]);
});

test('commentedPrsOnlyOffersTheShareStatistic', async () => {
  await expect(queryMetric(portsWith(), request({ metric: 'commentedPrs', statistic: 'median' }), now)).rejects.toThrow(
    UsageError,
  );
});
