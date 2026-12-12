import type { CommitActivity } from '../../source/git-history-source.js';
import { UsageError } from '../../errors.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, type Bucketing, checkPeriod, checkWorkingDays } from '../../calendar/periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import { countedDays } from '../../calendar/counted-days.js';
import { DAILY_RATE_UNIT, dailyRate, linesOf, LINE_PARTS, type LinePart } from '../../metrics/lines-changed.js';
import type { ShallowNote } from '../../metrics/shallow-note.js';
import type { Panel } from '../../metrics/panel.js';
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

export interface GitDashboardMetric {
  id: string;
  unit: string;
  rows: GitDashboardRow[];
  singleValue: SampleSummary;
  trend: Trend;
}

export interface GitDashboard {
  period: string;
  range: DateRange;
  n: number;
  fetchedAt: string;
  dayPeriodMaxMonths: number;
  repositories: string[];
  workSchedule?: WorkSchedule;
  metrics: GitDashboardMetric[];
  panels: Panel[];
  emptyMessage: string;
}

const EMPTY_MESSAGE = 'No commits in this range';
const NO_RATE_IN_RANGE = 'No working days in this range, so there is no daily rate';
const NO_RATE_IN_PERIODS = 'Periods shown as a gap have no working days, so they have no daily rate';

const PART_IDS: Record<LinePart, string> = {
  changed: 'linesChanged',
  added: 'linesAdded',
  deleted: 'linesDeleted',
};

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

function asTotal<Summary extends SampleSummary>(summary: Summary): Summary {
  return { ...summary, values: { total: summary.values['perDay'] ?? null } };
}

interface Statistic {
  id: string;
  unit: string;
  key: 'total' | 'perDay';
  rowOf(totals: PeriodTotals): GitDashboardRow;
}

function metricOf(
  { id, unit, key, rowOf }: Statistic,
  periods: PeriodTotals[],
  whole: PeriodTotals,
  period: string,
): GitDashboardMetric {
  const rows = periods.map(rowOf);
  const { n, values, noCountedDays } = rowOf(whole);
  const singleValue = { n, values, ...(noCountedDays ? { noCountedDays } : {}) };
  const trend = trendOf(rows, key, period);
  const shown = <Summary extends SampleSummary>(summary: Summary): Summary =>
    key === 'perDay' ? asTotal(summary) : summary;
  return { id, unit, rows: rows.map(shown), singleValue: shown(singleValue), trend };
}

function metricsOf(periods: PeriodTotals[], whole: PeriodTotals, period: string): GitDashboardMetric[] {
  const totals = LINE_PARTS.map((part) => ({
    id: PART_IDS[part],
    unit: 'lines',
    key: 'total' as const,
    rowOf: (row: PeriodTotals) => totalRowOf(row, part),
  }));
  const rates = LINE_PARTS.map((part) => ({
    id: `${PART_IDS[part]}PerDay`,
    unit: DAILY_RATE_UNIT,
    key: 'perDay' as const,
    rowOf: (row: PeriodTotals) => rateRowOf(row, part),
  }));
  return [...totals, ...rates].map((statistic) => metricOf(statistic, periods, whole, period));
}

function noRateNoticeOf(periods: PeriodTotals[], whole: PeriodTotals): Panel[] {
  if (whole.days === 0) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_RANGE }];
  if (periods.some(({ days }) => days === 0)) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_PERIODS }];
  return [];
}

function panelsOf(shallowNotes: ShallowNote[], periods: PeriodTotals[], whole: PeriodTotals): Panel[] {
  const shallow = shallowNotes.map(({ text }): Panel => ({ kind: 'notice', tone: 'warning', text }));
  return [...shallow, ...noRateNoticeOf(periods, whole)];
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
  return {
    period: request.period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    metrics: metricsOf(periods, whole, request.period),
    panels: panelsOf(shallowNotes, periods, whole),
    emptyMessage: EMPTY_MESSAGE,
  };
}
