import { agentRuleOf } from '../../agent-rule.js';
import type { CommitActivity } from '../../source/git-history-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, type Bucketing } from '../../calendar/periods.js';
import { DAY_PERIOD_MAX_MONTHS, type QueryPeriod } from '../../calendar/range.js';
import { resolvePeriods } from '../../calendar/resolve-periods.js';
import { countedDays } from '../../calendar/counted-days.js';
import { gitMetrics } from '../../metrics/definitions/git.js';
import type {
  CommitCount,
  CommitMeasurement,
  CommitMetricDefinition,
  SummedCommitMetric,
} from '../../metrics/definitions/types.js';
import { dailyRate } from '../../metrics/daily-rate.js';
import type { ShallowNote } from '../../metrics/shallow-note.js';
import type { Panel } from '../../metrics/panel.js';
import type { MetricOptions } from '../../metrics/metric-option.js';
import { chartOf, readingsOf, type MetricChart } from '../../metrics/metric-chart.js';
import type { ViewKind } from '../../metrics/view-kind.js';
import { presentationOf, type MetricPresentation, type Presentation } from '../../metrics/presentation.js';
import type { WorkSchedule } from '../../calendar/work-schedule.js';
import type { Sprint } from '../../calendar/sprint.js';
import type { SampleSummary } from '../../metrics/sample-summary.js';
import { trendOf, type Trend } from '../../metrics/trend.js';
import type { Statistic } from '../../metrics/statistics.js';
import { checkAvailable, readCommits, type GitHistoryPorts } from './git-metric-query.js';

export interface GitDashboardRequest {
  period: string;
  fitPeriod?: boolean | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
}

export interface GitDashboardRow extends SampleSummary {
  period: string;
  since: string;
  until: string;
  inProgress?: true;
}

export interface GitDashboardMetric {
  id: string;
  unit: string;
  presentation: MetricPresentation;
  chart?: MetricChart;
  view?: ViewKind;
  rows: GitDashboardRow[];
  singleValue: SampleSummary;
  trend: Trend;
  onlyAuthor?: boolean;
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

interface PeriodTotals {
  period: string;
  covers: DateRange;
  n: number;
  commits: CommitActivity[];
  inProgress: boolean;
  partial: boolean;
  days: number;
}

interface Reading {
  id: string;
  unit: string;
  presentation: Presentation;
  chart?: MetricChart;
  view?: ViewKind | undefined;
  readsAgents: boolean;
  key: Statistic;
  rowOf(totals: PeriodTotals): GitDashboardRow;
}

function inProgressOf({ inProgress }: PeriodTotals) {
  return inProgress ? { inProgress: true as const } : {};
}

function sumRowOf(totals: PeriodTotals, value: CommitCount): GitDashboardRow {
  const values = { total: value(totals.commits) };
  return {
    period: totals.period,
    ...totals.covers,
    n: totals.n,
    values,
    ...partialOf(totals),
    ...inProgressOf(totals),
  };
}

function rateRowOf(totals: PeriodTotals, value: CommitCount): GitDashboardRow {
  const perDay = dailyRate(value(totals.commits), totals.days);
  const noValue = perDay === null ? { noCountedDays: true as const } : {};
  return {
    period: totals.period,
    ...totals.covers,
    n: totals.n,
    values: { perDay },
    ...noValue,
    ...partialOf(totals),
    ...inProgressOf(totals),
  };
}

function partialOf({ partial }: PeriodTotals) {
  return partial ? { partial: true as const } : {};
}

function wholeRangeRowOf(
  totals: PeriodTotals,
  { value, detail, statistics }: CommitMetricDefinition,
  measurement: CommitMeasurement,
): GitDashboardRow {
  const described = detail?.(totals.commits, measurement);
  return {
    period: totals.period,
    ...totals.covers,
    n: totals.n,
    values: { [statistics[0]]: value(totals.commits, measurement) },
    ...(described ? { detail: described } : {}),
    ...inProgressOf(totals),
  };
}

function asTotal<Summary extends SampleSummary>(summary: Summary): Summary {
  return { ...summary, values: { total: summary.values['perDay'] ?? null } };
}

function metricOf(
  { id, unit, key, rowOf }: Reading,
  periods: PeriodTotals[],
  whole: PeriodTotals,
  period: QueryPeriod,
): Omit<GitDashboardMetric, 'presentation' | 'chart' | 'view'> {
  const rows = periods.map(rowOf);
  const { n, values, noCountedDays, detail } = rowOf(whole);
  const singleValue = { n, values, ...(noCountedDays ? { noCountedDays } : {}), ...(detail ? { detail } : {}) };
  const trend = trendOf(rows, key, period);
  const shown = <Summary extends SampleSummary>(summary: Summary): Summary =>
    key === 'perDay' ? asTotal(summary) : summary;
  return { id, unit, rows: rows.map(shown), singleValue: shown(singleValue), trend };
}

function totalAndRateOf(definition: SummedCommitMetric): { total: Reading; rate: Reading }[] {
  const { unit, dailyRate: rate, readsAgents = false } = definition;
  const shared = { chart: chartOf(definition), readsAgents };
  return readingsOf(definition).map((reading) => ({
    total: {
      ...shared,
      id: reading.id,
      unit,
      presentation: reading.presentation,
      key: 'total',
      rowOf: (row: PeriodTotals) => sumRowOf(row, reading.value),
    },
    rate: {
      ...shared,
      id: reading.dailyRateId,
      unit: rate.unit,
      presentation: reading.dailyRatePresentation,
      key: 'perDay',
      rowOf: (row: PeriodTotals) => rateRowOf(row, reading.value),
    },
  }));
}

function wholeRangeReadingOf(definition: CommitMetricDefinition, measurement: CommitMeasurement): Reading {
  const { id, unit, presentation, statistics, view, readsAgents = false } = definition;
  return {
    id,
    unit,
    presentation,
    view,
    readsAgents,
    key: statistics[0],
    rowOf: (row) => wholeRangeRowOf(row, definition, measurement),
  };
}

function metricsOf(
  periods: PeriodTotals[],
  whole: PeriodTotals,
  period: QueryPeriod,
  measurement: CommitMeasurement,
): GitDashboardMetric[] {
  const summed = gitMetrics.flatMap((definition) => (definition.dailyRate ? totalAndRateOf(definition) : []));
  const others = gitMetrics
    .filter((definition) => !definition.dailyRate)
    .map((definition) => wholeRangeReadingOf(definition, measurement));
  const readings = [...summed.map(({ total }) => total), ...summed.map(({ rate }) => rate), ...others];
  return readings.map((reading) => ({
    ...metricOf(reading, periods, whole, period),
    presentation: presentationOf(reading.presentation, measurement.agents.onlyAuthor),
    ...(reading.chart ? { chart: reading.chart } : {}),
    ...(reading.view ? { view: reading.view } : {}),
    ...(reading.readsAgents ? { onlyAuthor: measurement.agents.onlyAuthor } : {}),
  }));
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
    covers: bucket.covers,
    n: bucket.items.length,
    commits: bucket.items,
    inProgress: bucket.inProgress,
    partial: !bucket.whole,
    days: countedDays(bucket.span, today, bucketing.workSchedule),
  }));
}

function wholeOf(period: string, covers: DateRange, commits: CommitActivity[], days: number): PeriodTotals {
  return { period, covers, n: commits.length, commits, inProgress: false, partial: false, days };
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
  const measurement = { agents: await agentRuleOf(ports.agentList, request.options) };
  const whole = wholeOf(period, range, commits, countedDays(range, today, request.workSchedule));
  return {
    period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    metrics: metricsOf(periods, whole, period, measurement),
    panels: panelsOf(shallowNotes, periods, whole),
    emptyMessage: EMPTY_MESSAGE,
  };
}
