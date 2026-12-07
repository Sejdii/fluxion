import type { CommitActivity } from '../../source/git-history-source.js';
import { UsageError } from '../../errors.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, type Bucketing, checkPeriod, checkWorkingDays } from '../../calendar/periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import { countedDays } from '../../calendar/counted-days.js';
import { DAILY_RATE_UNIT, dailyRate, linesOf, LINE_PARTS, type LinePart } from '../../metrics/lines-changed.js';
import type { ShallowNote } from '../../metrics/shallow-note.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import type { SampleSummary } from '../../metrics/sample-summary.js';
import { trendOf, type Trend } from '../../metrics/trend.js';
import { checkAvailable, readCommits, type LinesChangedPorts } from './lines-changed-query.js';

export interface GitDashboardRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

export interface GitDashboardRow extends SampleSummary {
  period: string;
  inProgress?: true;
}

export interface GitDashboardStatistic {
  id: string;
  unit: string;
  rows: GitDashboardRow[];
  singleValue: SampleSummary;
  trend: Trend;
}

export interface GitDashboardPart extends GitDashboardStatistic {
  perDay: GitDashboardStatistic;
}

export interface GitDashboard {
  period: string;
  range: DateRange;
  n: number;
  fetchedAt: string;
  dayPeriodMaxMonths: number;
  repositories: string[];
  shallowNotes: ShallowNote[];
  workSchedule?: WorkSchedule;
  parts: Record<LinePart, GitDashboardPart>;
}

interface PeriodTotals {
  period: string;
  n: number;
  added: number;
  deleted: number;
  changed: number;
  inProgress: boolean;
  partial: boolean;
  days: number;
}

function flagsOf({ inProgress, partial }: PeriodTotals) {
  return { ...(partial ? { partial: true as const } : {}), ...(inProgress ? { inProgress: true as const } : {}) };
}

function totalRowOf(totals: PeriodTotals, part: LinePart): GitDashboardRow {
  return { period: totals.period, n: totals.n, values: { total: totals[part] }, ...flagsOf(totals) };
}

function rateRowOf(totals: PeriodTotals, part: LinePart): GitDashboardRow {
  const perDay = dailyRate(totals, part, totals.days);
  const noValue = perDay === null ? { noCountedDays: true as const } : {};
  return { period: totals.period, n: totals.n, values: { perDay }, ...noValue, ...flagsOf(totals) };
}

function rateOf(periods: PeriodTotals[], part: LinePart, whole: PeriodTotals, period: string): GitDashboardStatistic {
  const rows = periods.map((totals) => rateRowOf(totals, part));
  const { values, noCountedDays } = rateRowOf(whole, part);
  return {
    id: 'linesChanged',
    unit: DAILY_RATE_UNIT,
    rows,
    singleValue: { n: whole.n, values, ...(noCountedDays ? { noCountedDays } : {}) },
    trend: trendOf(rows, 'perDay', period),
  };
}

function partOf(periods: PeriodTotals[], part: LinePart, whole: PeriodTotals, period: string): GitDashboardPart {
  const rows = periods.map((totals) => totalRowOf(totals, part));
  return {
    id: 'linesChanged',
    unit: 'lines',
    rows,
    singleValue: { n: whole.n, values: { total: whole[part] } },
    trend: trendOf(rows, 'total', period),
    perDay: rateOf(periods, part, whole, period),
  };
}

function checkDayPeriodLimit(period: string, range: DateRange): void {
  if (period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
}

function periodsOf(bucketing: Bucketing, commits: CommitActivity[], now: Date, today: string): PeriodTotals[] {
  return bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) => ({
    period: bucket.label,
    n: bucket.items.length,
    ...linesOf(bucket.items),
    inProgress: bucket.inProgress,
    partial: !bucket.whole,
    days: countedDays(bucket.span, today, bucketing.workSchedule),
  }));
}

function wholeOf(period: string, commits: CommitActivity[], days: number): PeriodTotals {
  return { period, n: commits.length, ...linesOf(commits), inProgress: false, partial: false, days };
}

export async function queryGitDashboard(
  ports: LinesChangedPorts,
  request: GitDashboardRequest,
  now: Date,
): Promise<GitDashboard> {
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const range = resolveRange(request.period, request.since, request.until, calendarDateOf(now, timeZone));
  const bucketing = { period: request.period, range, workSchedule: request.workSchedule };
  checkDayPeriodLimit(request.period, range);
  checkWorkingDays(bucketing);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const { commits, shallowNotes } = await readCommits(ports.history, repositories, range, timeZone);
  const today = calendarDateOf(now, timeZone);
  const periods = periodsOf(bucketing, commits, now, today);
  const whole = wholeOf(request.period, commits, countedDays(range, today, request.workSchedule));
  const parts = Object.fromEntries(LINE_PARTS.map((part) => [part, partOf(periods, part, whole, request.period)]));
  return {
    period: request.period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    shallowNotes,
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    parts: parts as Record<LinePart, GitDashboardPart>,
  };
}
