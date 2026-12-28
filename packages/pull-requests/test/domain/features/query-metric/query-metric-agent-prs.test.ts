import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryAgentListSetting } from '@fluxion/people';
import {
  Account,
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

function mergedBy(number: number, login: string): PullRequestActivity {
  return {
    number,
    author: new Account(login, false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: '2026-02-10T12:00:00Z',
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    commitAuthors: [{ login: 'claude', email: 'noreply@anthropic.com' }],
  };
}

function query(overrides: Partial<MetricRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [mergedBy(1, 'claude'), mergedBy(2, 'ann')]);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
    agentList: new InMemoryAgentListSetting(),
  };
  const request = {
    family: 'pr',
    metric: 'agentPrs',
    statistic: 'share',
    period: 'monthly',
    since: '2026-02-01',
    until: '2026-02-28',
    ...overrides,
  };
  return queryMetric(ports, request, now);
}

test('aRowCarriesTheShareAndTheCounts', async () => {
  const result = await query();

  expect(result.rows).toEqual([
    { period: '2026-02', n: 2, value: 100, lowSample: true, agents: { agent: 2, judged: 2, unjudged: 0 } },
  ]);
});

test('onlyAuthorCountsWhatAgentsOpened', async () => {
  const result = await query({ options: { onlyAuthor: true } });

  expect(result.rows[0]?.value).toBe(50);
});

test('onlyAuthorIsAUsageErrorForOtherMetrics', async () => {
  const result = query({ metric: 'prSize', statistic: 'median', options: { onlyAuthor: true } });

  await expect(result).rejects.toThrow('Option "onlyAuthor" works only with agentPrs');
});

test('anUnreadableAgentListDoesNotBreakOtherMetrics', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [mergedBy(1, 'ann')]);
  const agentList = { get: () => Promise.reject(new UsageError('Invalid agent list')) };
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
    agentList,
  };
  const request = { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'monthly', since: '2026-02-01' };

  const result = await queryMetric(ports, request, now);

  expect(result.rows[0]?.value).toBe(1);
});
