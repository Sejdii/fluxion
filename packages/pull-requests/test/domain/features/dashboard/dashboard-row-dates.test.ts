import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryPullRequestSource, InMemoryRepositoryFinder } from '#src/domain/index.ts';
import type { WorkSchedule } from '@fluxion/insight';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const now = new Date('2026-03-20T10:00:00Z');
const weekdays: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};

async function rowDates(request: Omit<DashboardRequest, 'family'>): Promise<string[]> {
  const ports = {
    pullRequests: new InMemoryPullRequestSource(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(),
  };
  const dashboard = await readPullRequests(ports, request, now);
  return (dashboard.metrics[0]?.rows ?? []).map((row) => `${row.since}..${row.until}`);
}

test('everyRowCarriesTheFirstAndLastDayOfItsPeriodClippedToTheRange', async () => {
  const dates = await rowDates({ period: 'monthly', since: '2026-01-15', until: '2026-03-10' });

  expect(dates).toEqual(['2026-01-15..2026-01-31', '2026-02-01..2026-02-28', '2026-03-01..2026-03-10']);
});

test('aDayRowUnderAWorkScheduleCoversTheNonWorkingDaysCountedInIt', async () => {
  const dates = await rowDates({ period: 'daily', since: '2026-03-07', until: '2026-03-14', workSchedule: weekdays });

  expect(dates).toEqual([
    '2026-03-07..2026-03-09',
    '2026-03-10..2026-03-10',
    '2026-03-11..2026-03-11',
    '2026-03-12..2026-03-12',
    '2026-03-13..2026-03-14',
  ]);
});

test('theRowOfTheWholeRangeCoversIt', async () => {
  const dates = await rowDates({ period: 'overall', since: '2026-02-01', until: '2026-03-10' });

  expect(dates).toEqual(['2026-02-01..2026-03-10']);
});
