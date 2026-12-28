import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryPullRequestSource, InMemoryRepositoryFinder, type Dashboard } from '#src/domain/index.ts';
import { UsageError } from '@fluxion/insight';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const now = new Date('2026-03-20T10:00:00Z');

function fitted(request: Omit<DashboardRequest, 'family' | 'fitPeriod'>): Promise<Dashboard> {
  const ports = {
    pullRequests: new InMemoryPullRequestSource(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(),
  };
  return readPullRequests(ports, { ...request, fitPeriod: true }, now);
}

test.each([
  { asked: 'monthly', since: '2025-01-01', until: '2025-06-30', used: 'monthly' },
  { asked: 'monthly', since: '2025-01-01', until: '2025-05-31', used: 'weekly' },
  { asked: 'weekly', since: '2026-03-02', until: '2026-03-13', used: 'daily' },
  { asked: 'yearly', since: '2025-01-01', until: '2025-12-31', used: 'monthly' },
  { asked: 'yearly', since: '2025-12-01', until: '2025-12-31', used: 'daily' },
  { asked: 'daily', since: '2026-03-02', until: '2026-03-03', used: 'daily' },
])('$asked from $since to $until is read as $used', async ({ asked, since, until, used }) => {
  const dashboard = await fitted({ period: asked, since, until });

  expect(dashboard.period).toBe(used);
});

test('theRowsFollowThePeriodUsed', async () => {
  const dashboard = await fitted({ period: 'monthly', since: '2026-02-02', until: '2026-02-15' });

  expect(dashboard.metrics[0]?.rows).toHaveLength(14);
});

test('aSprintPeriodIsNeverSteppedDown', async () => {
  const sprint = { start: '2026-03-02', end: '2026-03-15' };

  const dashboard = await fitted({ period: 'sprint', since: '2026-03-02', until: '2026-03-15', sprint });

  expect(dashboard.period).toBe('sprint');
});

test('aRangeWithoutWorkingDaysKeepsTheLastPeriodThatHasRows', async () => {
  const workSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };

  const dashboard = await fitted({ period: 'monthly', since: '2026-03-07', until: '2026-03-08', workSchedule });

  expect(dashboard.period).toBe('weekly');
});

test('theDayPeriodLimitStillHolds', async () => {
  const query = fitted({ period: 'daily', since: '2025-01-01', until: '2026-03-01' });

  await expect(query).rejects.toThrow(UsageError);
});
