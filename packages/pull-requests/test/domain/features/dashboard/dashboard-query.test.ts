import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { DataError, LOW_SAMPLE_THRESHOLD, UsageError } from '@fluxion/insight';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

function mergedAt(timestamp: string, number: number, additions = 1): PullRequestActivity {
  return {
    number,
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: timestamp,
    additions,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function portsWith(...pullRequests: PullRequestActivity[]): MetricPorts {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  return {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
}

function request(overrides: Partial<DashboardRequest> = {}): DashboardRequest {
  return { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
}

test('overviewHasOneEntryPerRegistryMetricOfTheFamily', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.metrics.map((metric) => metric.id)).toEqual([
    'prsMerged',
    'reviewWaitingTime',
    'totalReviewTime',
    'prSize',
    'comments',
    'reviewers',
    'agentPrs',
  ]);
});

test('overviewCarriesRangeStatusFactsAndLowSampleThreshold', async () => {
  const overview = await readPullRequests(portsWith(mergedAt('2026-03-01T10:00:00Z', 1)), request(), now);

  expect(overview).toMatchObject({
    range: { since: '2026-02-01', until: '2026-03-20' },
    n: 1,
    fetchedAt: '2026-03-20T10:00:00.000Z',
    lowSampleThreshold: LOW_SAMPLE_THRESHOLD,
  });
});

test('overviewHasNoPreviousRange', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview).not.toHaveProperty('previousRange');
});

test('prsMergedRowsCarryTheTotalWithN', async () => {
  const ports = portsWith(mergedAt('2026-02-05T10:00:00Z', 1), mergedAt('2026-02-06T10:00:00Z', 2));

  const overview = await readPullRequests(ports, request(), now);

  expect(overview.metrics[0]?.rows[0]).toEqual({
    period: '2026-02',
    since: '2026-02-01',
    until: '2026-02-28',
    n: 2,
    values: { total: 2 },
  });
});

test('perPullRequestRowsCarryMedianAndP90', async () => {
  const sizes = [1, 2, 3, 4, 5];
  const ports = portsWith(...sizes.map((size) => mergedAt('2026-02-05T10:00:00Z', size, size)));

  const overview = await readPullRequests(ports, request(), now);

  expect(overview.metrics[3]?.rows[0]).toEqual({
    period: '2026-02',
    since: '2026-02-01',
    until: '2026-02-28',
    n: 5,
    values: { median: 3, p90: 5 },
  });
});

function withComments(pullRequest: PullRequestActivity, humans: number, replies = 0): PullRequestActivity {
  const human = { actor: new Account('bob', false), at: '2026-02-05T11:00:00Z' };
  const bot = { actor: new Account('ci', true), at: '2026-02-05T11:00:00Z' };
  const author = { actor: new Account('ann', false), at: '2026-02-05T12:00:00Z' };
  return {
    ...pullRequest,
    comments: [...Array<typeof human>(humans).fill(human), bot, ...Array<typeof author>(replies).fill(author)],
  };
}

test('commentsRowsCarryTheTotalOfHumanCommentsIncludingAuthorRepliesAndExcludingBots', async () => {
  const ports = portsWith(
    withComments(mergedAt('2026-02-05T10:00:00Z', 1), 2, 1),
    withComments(mergedAt('2026-02-06T10:00:00Z', 2), 4),
  );

  const comments = (await readPullRequests(ports, request(), now)).metrics[4];

  expect(comments?.rows[0]).toMatchObject({ period: '2026-02', n: 2, values: { median: 3.5, total: 7 } });
  expect(comments?.singleValue.values['total']).toBe(7);
});

test('commentsTotalIsZeroForAPeriodWithoutMergedPullRequests', async () => {
  const comments = (await readPullRequests(portsWith(), request(), now)).metrics[4];

  expect(comments?.rows[0]?.values['total']).toBe(0);
});

test('emptyPeriodIsARowWithoutValues', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.metrics[3]?.rows[0]).toEqual({
    period: '2026-02',
    since: '2026-02-01',
    until: '2026-02-28',
    n: 0,
    values: {},
    lowSample: true,
  });
});

test('unfinishedPeriodIsMarkedInProgress', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.metrics[0]?.rows[1]?.inProgress).toBe(true);
});

test('theSingleValueCoversTheWholeRange', async () => {
  const ports = portsWith(
    mergedAt('2026-03-01T10:00:00Z', 1, 10),
    mergedAt('2026-03-02T10:00:00Z', 2, 20),
    mergedAt('2026-01-10T10:00:00Z', 3, 40),
  );

  const overview = await readPullRequests(ports, request(), now);

  expect(overview.metrics[3]?.singleValue).toEqual({ n: 2, values: { median: 15 }, lowSample: true });
});

test('metricsCarryNoChangeAgainstAPreviousRange', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.metrics.filter((metric) => 'tiles' in metric)).toEqual([]);
});

async function loadedSource(): Promise<InMemoryPullRequestSource> {
  const source = new InMemoryPullRequestSource();
  source.set(repository, [mergedAt('2026-03-01T10:00:00Z', 1)]);
  await readPullRequests(
    {
      pullRequests: source,
      publicHolidays: new InMemoryPublicHolidays(),
      repositories: new InMemoryRepositoryFinder(repository),
    },
    request(),
    now,
  );
  return source;
}

test('aLoadFetchesOnlyTheSelectedRange', async () => {
  const source = await loadedSource();

  expect(source.requested).toEqual([{ since: '2026-02-01', until: '2026-03-20' }]);
});

test('aLoadDoesNotCountMergedPullRequests', async () => {
  const source = await loadedSource();

  expect(source.counted).toEqual([]);
});

test('metricsDeclareTheirUnit', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.metrics.map((metric) => metric.unit)).toEqual([
    undefined,
    'hours',
    'hours',
    'lines',
    undefined,
    undefined,
    'share',
  ]);
});

test('unsupportedPeriodIsAUsageError', async () => {
  await expect(readPullRequests(portsWith(), request({ period: 'hourly' }), now)).rejects.toThrow(UsageError);
});

test('failingRepositoryIsNamedInTheDataError', async () => {
  const failing = {
    mergedPullRequests: () => Promise.reject(new DataError('boom')),
    countMergedPullRequests: () => Promise.resolve(0),
    repositoryExists: () => Promise.resolve(true),
    pullRequest: () => Promise.resolve(undefined),
  };
  const ports = {
    pullRequests: failing,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };

  await expect(readPullRequests(ports, request(), now)).rejects.toThrow('acme/app: boom');
});

test('overviewNamesThePooledRepositories', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.repositories).toEqual(['acme/app']);
});

test('overviewStatesTheLongestRangeThatAllowsTheDayPeriod', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect(overview.dayPeriodMaxMonths).toBe(12);
});

test('overviewRejectsTheDayPeriodOverTwelveMonths', async () => {
  const overview = readPullRequests(
    portsWith(),
    request({ period: 'daily', since: '2025-03-01', until: '2026-03-20' }),
    now,
  );

  await expect(overview).rejects.toThrow('The day period needs a range of at most 12 months');
});

test('overviewAcceptsTheDayPeriodForExactlyTwelveMonths', async () => {
  const overview = await readPullRequests(
    portsWith(),
    request({ period: 'daily', since: '2025-04-01', until: '2026-03-31' }),
    now,
  );

  expect(overview.range.since).toBe('2025-04-01');
});

function reviewedOn(readyAt: string, commentedAt: string, mergedOn: string, number: number): PullRequestActivity {
  return {
    ...mergedAt(mergedOn, number),
    createdAt: readyAt,
    comments: [{ actor: new Account('bob', false), at: commentedAt }],
  };
}

test('workScheduleIsAppliedToTheSingleValueAndRows', async () => {
  const schedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
  const ports = portsWith(reviewedOn('2026-03-06T17:00:00Z', '2026-03-09T10:00:00Z', '2026-03-10T10:00:00Z', 1));

  const plain = await readPullRequests(ports, request(), now);
  const working = await readPullRequests(ports, request({ workSchedule: schedule }), now);
  const waiting = (dashboard: typeof plain) => dashboard.metrics.find((metric) => metric.id === 'reviewWaitingTime');

  expect(waiting(plain)?.singleValue.values.median).toBe(65);
  expect(waiting(working)?.singleValue.values.median).toBe(1);
  expect(waiting(working)?.rows.at(-1)?.values.median).toBe(1);
  expect(working.workSchedule).toEqual(schedule);
});

test('overviewEchoesNoScheduleWhenNoneIsSet', async () => {
  const overview = await readPullRequests(portsWith(), request(), now);

  expect('workSchedule' in overview).toBe(false);
});
