import { expect, test } from 'vitest';
import {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  queryDashboard,
  type DashboardRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '../../../src/index.js';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const selectedDay = '2026-03-02';
const previousDay = '2026-01-10';

function merged(day: string, count: number, additions: number): PullRequestActivity[] {
  return Array.from({ length: count }, (_, number) => ({
    number,
    author: { login: 'ann', isBot: false },
    createdAt: '2025-01-01T00:00:00Z',
    mergedAt: `${day}T10:00:00Z`,
    additions,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  }));
}

async function changesOf(metricId: string, pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(repository) };
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20', ...overrides };
  const dashboard = await queryDashboard(ports, request, now);
  return dashboard.metrics.find((metric) => metric.id === metricId)?.tiles.changes;
}

test('everyStatisticAndTheMergedCountCarryTheirPercentChange', async () => {
  const changes = await changesOf('prSize', [...merged(selectedDay, 6, 15), ...merged(previousDay, 5, 10)]);

  expect(changes).toEqual({ median: { percent: 50, current: 15, previous: 10 }, p90: { percent: 50, current: 15, previous: 10 }, n: { percent: 20, current: 6, previous: 5 } });
});

test('aSkippedComparisonIsTheReasonOfEveryChange', async () => {
  const changes = await changesOf('prSize', merged(selectedDay, 6, 1), { compare: 'never' });

  expect(changes).toEqual({ median: { skipped: 'turnedOff' }, p90: { skipped: 'turnedOff' }, n: { skipped: 'turnedOff' } });
});

test('aPreviousRangeWithoutMergedPullRequestsGivesNoChange', async () => {
  const changes = await changesOf('prSize', merged(selectedDay, 6, 1));

  expect(changes).toEqual({ median: { skipped: 'noPreviousPullRequests' }, p90: { skipped: 'noPreviousPullRequests' }, n: { skipped: 'noPreviousPullRequests' } });
});

test('aLowSamplePreviousRangeStillComparesTheMergedCount', async () => {
  const changes = await changesOf('prSize', [...merged(selectedDay, 12, 1), ...merged(previousDay, 3, 1)]);

  expect(changes).toEqual({ median: { skipped: 'previousLowSample' }, p90: { skipped: 'previousLowSample' }, n: { percent: 300, current: 12, previous: 3 } });
});

test('aLowSampleSelectedRangeStillComparesTheMergedCount', async () => {
  const changes = await changesOf('prSize', [...merged(selectedDay, 3, 1), ...merged(previousDay, 6, 1)]);

  expect(changes).toEqual({ median: { skipped: 'selectedLowSample' }, p90: { skipped: 'selectedLowSample' }, n: { percent: -50, current: 3, previous: 6 } });
});

test('thePreviousRangeIsNamedFirstWhenBothRangesAreLowSamples', async () => {
  const changes = await changesOf('prSize', [...merged(selectedDay, 3, 1), ...merged(previousDay, 3, 1)]);

  expect(changes?.['median']).toEqual({ skipped: 'previousLowSample' });
});

test('aCountMetricIsComparedHoweverFewPullRequestsThereAre', async () => {
  const changes = await changesOf('prsMerged', [...merged(selectedDay, 3, 1), ...merged(previousDay, 2, 1)]);

  expect(changes).toEqual({ total: { percent: 50, current: 3, previous: 2 }, n: { percent: 50, current: 3, previous: 2 } });
});

test('aPreviousValueOfZeroGivesNoChange', async () => {
  const changes = await changesOf('comments', [...merged(selectedDay, 6, 1), ...merged(previousDay, 6, 1)]);

  expect(changes?.['total']).toEqual({ skipped: 'previousZero' });
});

test('thePercentIsRoundedToAWholeNumber', async () => {
  const changes = await changesOf('prsMerged', [...merged(selectedDay, 7, 1), ...merged(previousDay, 6, 1)]);

  expect(changes?.['total']).toEqual({ percent: 17, current: 7, previous: 6 });
});
