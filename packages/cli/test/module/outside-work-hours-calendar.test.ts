import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import type { GroupResult } from '@fluxion/insight';
import {
  InMemoryPullRequestSource,
  type CalendarHeatmap,
  type PullRequestActivity,
  type WeeklyHeatmap,
} from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli, composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';
import { outcomeOf } from '#test/run-cli.ts';

const WEDNESDAY_OFF = '2026-03-11';
const SCHEDULE_FLAGS = ['--work-days', 'mon-fri', '--work-hours', '08:00-16:00', '--timezone', 'UTC'];
const FLAGS = [...SCHEDULE_FLAGS, '--holidays', WEDNESDAY_OFF, '--outside-work-hours'];
const MARCH = ['--since', '2026-03-01', '--until', '2026-03-31'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const SATURDAY = '2026-03-07';
const MONDAY = '2026-03-09';

function mergedAt(instant: string, number: number): PullRequestActivity {
  return { ...mergedOn(instant.slice(0, 10), number), createdAt: instant, mergedAt: instant };
}

const PULL_REQUESTS = [
  mergedAt(`${SATURDAY}T10:00:00Z`, 1),
  mergedAt(`${MONDAY}T10:00:00Z`, 2),
  mergedAt(`${MONDAY}T20:00:00Z`, 3),
  mergedAt(`${WEDNESDAY_OFF}T10:00:00Z`, 4),
];

function commitOn(date: string): CommitActivity {
  return {
    committedAt: `${date}T10:00:00Z`,
    additions: 31,
    deletions: 0,
    isRevert: false,
    authorEmail: 'ann@acme.dev',
    coAuthorEmails: [],
  };
}

function adapters() {
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(web, PULL_REQUESTS);
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [commitOn(SATURDAY), commitOn(WEDNESDAY_OFF)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  return adaptersOver({ pullRequests, gitHistory, repositories });
}

async function queried<Result>(args: string[]): Promise<Result> {
  const { stdout } = await outcomeOf(composeCli(adapters()), [...args, ...FLAGS, '--json']);
  return JSON.parse(stdout) as Result;
}

test('theDayPeriodHasEveryDayAndPutsASaturdayMergeOnSaturday', async () => {
  const { rows } = await queried<{ rows: unknown[] }>([
    ...['pr', 'prsMerged', 'total', 'daily'],
    ...['--since', '2026-03-06', '--until', MONDAY],
  ]);

  expect(rows).toMatchObject([
    { period: '2026-03-06', n: 0 },
    { period: SATURDAY, n: 1 },
    { period: '2026-03-08', n: 0 },
    { period: MONDAY, n: 2 },
  ]);
});

test.each([
  { metric: 'linesChanged', total: 62 },
  { metric: 'commits', total: 2 },
])('theDailyRateOf $metric DividesByEveryCalendarDay', async ({ metric, total }) => {
  const { rows } = await queried<{ rows: { value: number }[] }>(['git', metric, 'perDay', 'monthly', ...MARCH]);

  expect(rows[0]?.value).toBeCloseTo(total / 31);
});

test('thePullRequestWeekdayBreakdownShowsEveryWeekdayAndLeavesNothingOut', async () => {
  const result = await queried<{ days: { weekday: string; n: number }[]; nonWorking: number }>([
    ...['pr', 'totalReviewTime', 'weekdays', 'overall'],
    ...MARCH,
  ]);

  expect(result.days.map(({ weekday, n }) => [weekday, n])).toEqual(
    WEEKDAYS.map((weekday) => [weekday, { mon: 2, wed: 1, sat: 1 }[weekday] ?? 0]),
  );
  expect(result.nonWorking).toBe(0);
});

test('theCommitWeekdayBreakdownCountsEveryDateOfTheRange', async () => {
  const result = await queried<{ days: { weekday: string; dayCount: number; total: number }[]; nonWorking: number }>([
    ...['git', 'commits', 'weekdays', 'overall'],
    ...MARCH,
  ]);

  expect(result.days.map(({ weekday, dayCount, total }) => [weekday, dayCount, total])).toEqual([
    ['mon', 5, 0],
    ['tue', 5, 0],
    ['wed', 4, 1],
    ['thu', 4, 0],
    ['fri', 4, 0],
    ['sat', 4, 1],
    ['sun', 5, 0],
  ]);
  expect(result.nonWorking).toBe(0);
});

async function heatmaps(): Promise<{ weekly: WeeklyHeatmap; calendar: CalendarHeatmap }> {
  const workSchedule = {
    days: ['mon' as const, 'tue' as const, 'wed' as const, 'thu' as const, 'fri' as const],
    start: '08:00',
    end: '16:00',
    timeZone: 'UTC',
    holidays: [WEDNESDAY_OFF],
    outsideHours: true as const,
  };
  const api = dashboardServer(await composeDashboard(adapters(), { workSchedule }), '/srv/web');
  const response = await api.request('/api/pr/jobs?period=monthly&since=2026-03-01&until=2026-03-31', {
    method: 'POST',
  });
  const body = (await response.json()) as GroupResult;
  const panels = body.metrics.flatMap((metric) => metric.panels ?? []) as {
    kind: string;
    heatmap: unknown;
  }[];
  const heatmapOf = (kind: string) => panels.find((panel) => panel.kind === kind)?.heatmap;
  return {
    weekly: heatmapOf('weekly-heatmap') as WeeklyHeatmap,
    calendar: heatmapOf('calendar-heatmap') as CalendarHeatmap,
  };
}

test('theWeeklyHeatmapShowsTheWholeWeekAndCountsApartOnlyWhatFallsInsideTheWorkingHours', async () => {
  const { weekly } = await heatmaps();

  const { merged } = weekly;
  expect(merged.weekdays).toEqual(WEEKDAYS);
  expect(merged.hours).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
  expect({ outside: merged.outside, total: merged.total }).toEqual({ outside: 1, total: 4 });
});

test('theCalendarHeatmapCountsEveryDateAndMarksNoHoliday', async () => {
  const { calendar } = await heatmaps();

  expect(calendar.weekdays).toEqual(WEEKDAYS);
  expect(calendar.cells).toHaveLength(31);
  expect({ outside: calendar.outside, holidays: calendar.holidays }).toEqual({ outside: 0, holidays: [] });
});
