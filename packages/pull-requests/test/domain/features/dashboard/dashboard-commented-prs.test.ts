import { panelOf as metricPanelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { Account, type PullRequestActivity, type RepositoryRef } from '#src/domain/index.ts';
import { parseWorkSchedule } from '@fluxion/insight';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { finding, portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const ann = new Account('ann', false);
const bob = new Account('bob', false);

function pullRequest(number: number, mergedAt: string, commented: boolean): PullRequestActivity {
  const respondedAt = new Date(Date.parse(mergedAt) - 3_600_000).toISOString();
  return {
    number,
    author: ann,
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: commented ? [{ actor: bob, at: respondedAt }] : [],
    reviewComments: [],
    reviews: [],
  };
}

function month(prefix: string, commented: number, uncommented: number, first = 1): PullRequestActivity[] {
  return Array.from({ length: commented + uncommented }, (_, index) =>
    pullRequest(first + index, `${prefix}-10T12:00:00Z`, index < commented),
  );
}

async function dashboardOf(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const source = sourceOf([repository, pullRequests]);
  const ports = portsOver({ pullRequests: source, repositories: finding(repository) });
  return readPullRequests(ports, { period: 'monthly', since: '2026-01-01', until: '2026-03-20', ...overrides }, now);
}

async function panelOf(pullRequests: PullRequestActivity[], overrides: Partial<DashboardRequest> = {}) {
  const dashboard = await dashboardOf(pullRequests, overrides);
  return metricPanelOf(
    dashboard.metrics.find((metric) => metric.id === 'comments'),
    'share',
  )?.share;
}

test('commentedPrsIsAPanelOfCommentsAndNotAMetricOfItsOwn', async () => {
  const { metrics } = await dashboardOf(month('2026-02', 1, 1));

  expect(metrics.map((metric) => metric.id)).not.toContain('commentedPrs');
  expect(metrics.filter((metric) => metricPanelOf(metric, 'share')).map((metric) => metric.id)).toEqual([
    'totalReviewTime',
    'comments',
  ]);
});

test('eachPeriodHasTheShareAndTheStackedCounts', async () => {
  const panel = await panelOf([...month('2026-01', 4, 1), ...month('2026-02', 1, 5, 10)]);

  expect(panel?.rows.map(({ period, n, part, values }) => ({ period, n, part, share: values['share'] }))).toEqual([
    { period: '2026-01', n: 5, part: 4, share: 80 },
    { period: '2026-02', n: 6, part: 1, share: 16.7 },
    { period: '2026-03', n: 0, part: 0, share: undefined },
  ]);
});

test('theWholeRangeIsOneSingleValue', async () => {
  const panel = await panelOf([...month('2026-01', 4, 1), ...month('2026-02', 1, 5, 10)]);

  expect(panel?.singleValue).toMatchObject({ n: 11, part: 5, values: { share: 45.5 } });
});

test('aPeriodBelowTheThresholdIsFlaggedAsLowSample', async () => {
  const panel = await panelOf([...month('2026-01', 1, 1), ...month('2026-02', 3, 3, 10)]);

  expect(panel?.rows.slice(0, 2).map((row) => row.lowSample)).toEqual([true, undefined]);
});

test('authorOnlyPullRequestsAreNotCommented', async () => {
  const own = {
    ...pullRequest(1, '2026-02-10T12:00:00Z', false),
    comments: [{ actor: ann, at: '2026-02-10T11:00:00Z' }],
  };

  const panel = await panelOf([own]);

  expect(panel?.singleValue.part).toBe(0);
});

test('theWorkScheduleTimeZoneMovesAPullRequestToAnotherPeriod', async () => {
  const lateNight = [pullRequest(1, '2026-01-31T23:30:00Z', true)];

  const utc = await panelOf(lateNight);
  const tokyo = await panelOf(lateNight, {
    workSchedule: parseWorkSchedule({ days: 'mon-fri', hours: '09:00-17:00', timeZone: 'Asia/Tokyo' }),
  });

  expect(utc?.rows.map((row) => row.n)).toEqual([1, 0, 0]);
  expect(tokyo?.rows.map((row) => row.n)).toEqual([0, 1, 0]);
});

function yearOfShares(shares: number[]): PullRequestActivity[] {
  return shares.flatMap((commented, index) =>
    month(`2025-${String(index + 1).padStart(2, '0')}`, commented, 10 - commented, index * 100),
  );
}

test('theTrendFollowsTheShareOfPeriodsWithEnoughPullRequests', async () => {
  const panel = await panelOf(yearOfShares([9, 9, 8, 7, 6, 5, 4, 3, 2, 1]), {
    since: '2025-01-01',
    until: '2025-10-31',
  });

  expect(panel?.trend.verdict).toBe('falling');
});

test('theTrendLeavesOutLowSamplePeriods', async () => {
  const panel = await panelOf([...month('2026-01', 1, 1), ...month('2026-02', 1, 1, 10)]);

  expect(panel?.trend).toMatchObject({ verdict: 'notEnoughPeriods', usable: 0 });
});

test('thePanelOfCommentsIsTitledCommentedPrs', async () => {
  const panel = await panelOf(month('2026-02', 1, 1));

  expect(panel?.title).toBe('Commented PRs');
});
