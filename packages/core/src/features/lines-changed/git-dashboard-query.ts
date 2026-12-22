import type { CommitActivity } from '../../source/git-history-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, type Bucketing } from '../../calendar/periods.js';
import { DAY_PERIOD_MAX_MONTHS, type QueryPeriod } from '../../calendar/range.js';
import { resolvePeriods } from '../../calendar/resolve-periods.js';
import { countedDays } from '../../calendar/counted-days.js';
import { DAILY_RATE_UNIT, linesOf, LINE_PARTS, type LinePart } from '../../metrics/lines-changed.js';
import { commits as commitsMetric, COMMITS_DAILY_RATE_UNIT, COMMITS_UNIT } from '../../metrics/commits.js';
import { revertDetail, revertRate, revertShare } from '../../metrics/revert-rate.js';
import { dailyRate } from '../../metrics/daily-rate.js';
import type { ShallowNote } from '../../metrics/shallow-note.js';
import type { Panel } from '../../metrics/panel.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import type { Sprint } from '../../calendar/sprint.js';
import type { SampleSummary } from '../../metrics/sample-summary.js';
import { trendOf, type Trend } from '../../metrics/trend.js';
import { checkAvailable, readCommits, type GitHistoryPorts } from './git-metric-query.js';

export interface GitDashboardRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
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
  period: QueryPeriod;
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
  commits: CommitActivity[];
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

type Measure = (totals: PeriodTotals) => number;

function totalRowOf(totals: PeriodTotals, measure: Measure): GitDashboardRow {
  return { period: totals.period, n: totals.n, values: { total: measure(totals) }, ...flagsOf(totals) };
}

function rateRowOf(totals: PeriodTotals, measure: Measure): GitDashboardRow {
  const perDay = dailyRate(measure(totals), totals.days);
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
  period: QueryPeriod,
): GitDashboardMetric {
  const rows = periods.map(rowOf);
  const { n, values, noCountedDays } = rowOf(whole);
  const singleValue = { n, values, ...(noCountedDays ? { noCountedDays } : {}) };
  const trend = trendOf(rows, key, period);
  const shown = <Summary extends SampleSummary>(summary: Summary): Summary =>
    key === 'perDay' ? asTotal(summary) : summary;
  return { id, unit, rows: rows.map(shown), singleValue: shown(singleValue), trend };
}

interface Counted {
  id: string;
  unit: string;
  rateUnit: string;
  measure: Measure;
}

const COUNTED: Counted[] = [
  ...LINE_PARTS.map((part) => ({
    id: PART_IDS[part],
    unit: 'lines',
    rateUnit: DAILY_RATE_UNIT,
    measure: (totals: PeriodTotals) => totals[part],
  })),
  { id: commitsMetric.id, unit: COMMITS_UNIT, rateUnit: COMMITS_DAILY_RATE_UNIT, measure: (totals) => totals.n },
];

function shareRowOf(totals: PeriodTotals): GitDashboardRow {
  const detail = revertDetail(totals.commits);
  const inProgress = totals.inProgress ? { inProgress: true as const } : {};
  return {
    period: totals.period,
    n: totals.n,
    values: { share: revertShare(totals.commits) },
    ...(detail ? { detail } : {}),
    ...inProgress,
  };
}

function revertRateOf(periods: PeriodTotals[], whole: PeriodTotals, period: QueryPeriod): GitDashboardMetric {
  const rows = periods.map(shareRowOf);
  const { n, values, detail } = shareRowOf(whole);
  const singleValue = { n, values, ...(detail ? { detail } : {}) };
  return { id: revertRate.id, unit: 'share', rows, singleValue, trend: trendOf(rows, 'share', period) };
}

function metricsOf(periods: PeriodTotals[], whole: PeriodTotals, period: QueryPeriod): GitDashboardMetric[] {
  const totals = COUNTED.map(({ id, unit, measure }) => ({
    id,
    unit,
    key: 'total' as const,
    rowOf: (row: PeriodTotals) => totalRowOf(row, measure),
  }));
  const rates = COUNTED.map(({ id, rateUnit, measure }) => ({
    id: `${id}PerDay`,
    unit: rateUnit,
    key: 'perDay' as const,
    rowOf: (row: PeriodTotals) => rateRowOf(row, measure),
  }));
  const counted = [...totals, ...rates].map((statistic) => metricOf(statistic, periods, whole, period));
  return [...counted, revertRateOf(periods, whole, period)];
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

function periodsOf(bucketing: Bucketing, commits: CommitActivity[], now: Date, today: string): PeriodTotals[] {
  return bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) => ({
    period: bucket.label,
    n: bucket.items.length,
    commits: bucket.items,
    ...linesOf(bucket.items),
    inProgress: bucket.inProgress,
    partial: !bucket.whole,
    days: countedDays(bucket.span, today, bucketing.workSchedule),
  }));
}

function wholeOf(period: string, commits: CommitActivity[], days: number): PeriodTotals {
  return { period, n: commits.length, commits, ...linesOf(commits), inProgress: false, partial: false, days };
}

export async function queryGitDashboard(
  ports: GitHistoryPorts,
  request: GitDashboardRequest,
  now: Date,
): Promise<GitDashboard> {
  const { range, bucketing, today, timeZone } = resolvePeriods(request, now, true);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const { commits, shallowNotes } = await readCommits(ports.history, repositories, range, timeZone);
  const periods = periodsOf(bucketing, commits, now, today);
  const { period } = bucketing;
  const whole = wholeOf(period, commits, countedDays(range, today, request.workSchedule));
  return {
    period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    metrics: metricsOf(periods, whole, period),
    panels: panelsOf(shallowNotes, periods, whole),
    emptyMessage: EMPTY_MESSAGE,
  };
}
