import { presentationOf, type GroupResult, type MetricOptions, type Presentation } from '@fluxion/insight';
import { agentRuleOf } from '#src/domain/metrics/agent-commits.ts';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import {
  type DateRange,
  bucketsOf,
  type Bucketing,
  DAY_PERIOD_MAX_MONTHS,
  type QueryPeriod,
  resolvePeriods,
  countedDays,
  workingCalendarOf,
  type WorkSchedule,
  type Sprint,
} from '@fluxion/insight';
import { commitMetrics, sizeMetrics } from '#src/domain/metrics/definitions/git.ts';
import type {
  CommitCount,
  CommitMeasurement,
  CommitMetricDefinition,
  SummedCommitMetric,
} from '#src/domain/metrics/definitions/types.ts';
import { dailyRate } from '#src/domain/metrics/daily-rate.ts';
import type { ShallowNote } from '#src/domain/metrics/shallow-note.ts';
import type { NoticePanel } from '@fluxion/insight';
import { type MetricChart } from '@fluxion/insight';
import { chartOf, readingsOf } from '#src/domain/metrics/metric-chart.ts';
import type { ViewKind } from '@fluxion/insight';
import { type MetricPresentation } from '@fluxion/insight';
import type { CommitSummary } from '#src/domain/metrics/commit-summary.ts';
import { trendOf, type Trend } from '@fluxion/insight';
import type { Statistic } from '@fluxion/insight';
import { sizeMetricOf, type Buckets } from '#src/domain/metrics/size-metric.ts';
import type { DatedDelta } from '#src/domain/metrics/total-lines.ts';
import { checkAvailable, readCommits, readLineDeltas, type GitHistoryPorts } from '#src/domain/git-metric-query.ts';

export interface GitDashboardRequest {
  period: string;
  fitPeriod?: boolean | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
}

export interface GitDashboardRow extends CommitSummary, DateRange {
  period: string;
  inProgress?: true;
}

export interface GitDashboardMetric {
  id: string;
  unit: string;
  statistics: readonly Statistic[];
  presentation: MetricPresentation;
  chart?: MetricChart;
  view?: ViewKind;
  rows: GitDashboardRow[];
  singleValue: CommitSummary;
  trend: Trend;
  options?: MetricOptions;
}

export interface GitDashboard extends GroupResult {
  metrics: GitDashboardMetric[];
  panels: NoticePanel[];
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
  const noValue = perDay === undefined ? { noCountedDays: true as const } : {};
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

function asTotal<Summary extends CommitSummary>(summary: Summary): Summary {
  return { ...summary, values: { total: summary.values['perDay'] } };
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
  const isRate = key === 'perDay';
  const shown = <Summary extends CommitSummary>(summary: Summary): Summary => (isRate ? asTotal(summary) : summary);
  const statistics: Statistic[] = [isRate ? 'total' : key];
  return { id, unit, statistics, rows: rows.map(shown), singleValue: shown(singleValue), trend };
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
  const summed = commitMetrics.flatMap((definition) => (definition.dailyRate ? totalAndRateOf(definition) : []));
  const others = commitMetrics
    .filter((definition) => !definition.dailyRate)
    .map((definition) => wholeRangeReadingOf(definition, measurement));
  const readings = [...summed.map(({ total }) => total), ...summed.map(({ rate }) => rate), ...others];
  return readings.map((reading) => ({
    ...metricOf(reading, periods, whole, period),
    presentation: presentationOf(reading.presentation, measurement.agents.onlyAuthor),
    ...(reading.chart ? { chart: reading.chart } : {}),
    ...(reading.view ? { view: reading.view } : {}),
    ...(reading.readsAgents ? { options: { onlyAuthor: measurement.agents.onlyAuthor } } : {}),
  }));
}

function allMetricsOf(
  buckets: Buckets<PeriodTotals>,
  measurement: CommitMeasurement,
  deltas: DatedDelta[],
): GitDashboardMetric[] {
  const { periods, whole, period } = buckets;
  return [
    ...metricsOf(periods, whole, period, measurement),
    ...sizeMetrics.map((definition) => sizeMetricOf(definition, buckets, deltas)),
  ];
}

function noRateNoticeOf(periods: PeriodTotals[], whole: PeriodTotals): NoticePanel[] {
  if (whole.days === 0) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_RANGE }];
  if (periods.some(({ days }) => days === 0)) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_PERIODS }];
  return [];
}

function panelsOf(shallowNotes: ShallowNote[], periods: PeriodTotals[], whole: PeriodTotals): NoticePanel[] {
  const shallow = shallowNotes.map(({ text }): NoticePanel => ({ kind: 'notice', tone: 'warning', text }));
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
    days: countedDays(bucket.span, today, bucketing.calendar),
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
  const calendar = workingCalendarOf(request.workSchedule, ports.publicHolidays);
  const { range, bucketing, today, timeZone } = resolvePeriods({ ...request, calendar }, now, true);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const [{ commits, shallowNotes }, { deltas }] = await Promise.all([
    readCommits(ports.history, repositories, range, timeZone),
    readLineDeltas(ports.history, repositories, timeZone),
  ]);
  const periods = periodsOf(bucketing, commits, now, today);
  const { period } = bucketing;
  const measurement = { agents: await agentRuleOf(ports.agentList, request.options) };
  const whole = wholeOf(period, range, commits, countedDays(range, today, calendar));
  return {
    period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    metrics: allMetricsOf({ periods, whole, period }, measurement, deltas),
    panels: panelsOf(shallowNotes, periods, whole),
    emptyMessage: EMPTY_MESSAGE,
  };
}
