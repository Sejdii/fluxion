import { presentationOf, type GroupResult, type MetricOptions, type Presentation } from '@fluxion/insight';
import { agentRuleOf } from '#src/domain/metrics/agent-commits.ts';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import {
  type DateRange,
  bucketsOf,
  type Bucketing,
  DAY_PERIOD_MAX_MONTHS,
  resolvePeriods,
  countedDays,
  type GroupQuery,
  seriesOf,
} from '@fluxion/insight';
import { commitMetrics, sizeMetrics } from '#src/domain/metrics/definitions/git.ts';
import type {
  CommitCount,
  CommitMeasurement,
  CommitMetricDefinition,
  CommitValue,
  SummedCommitMetric,
} from '#src/domain/metrics/definitions/types.ts';
import type { ShallowNote } from '#src/domain/metrics/shallow-note.ts';
import type { NoticePanel } from '@fluxion/insight';
import { type MetricChart } from '@fluxion/insight';
import { chartOf, readingsOf } from '#src/domain/metrics/metric-chart.ts';
import type { ViewKind } from '@fluxion/insight';
import { type MetricPresentation } from '@fluxion/insight';
import { summarizeCommits, type CommitSummary, type PeriodMeasure } from '#src/domain/metrics/commit-summary.ts';
import type { Trend } from '@fluxion/insight';
import type { Statistic } from '@fluxion/insight';
import { sizeMetricOf, type Buckets } from '#src/domain/metrics/size-metric.ts';
import type { DatedDelta } from '#src/domain/metrics/total-lines.ts';
import type { GitMetricPanel } from '#src/domain/metrics/metric-panels.ts';
import { weekdayRatesOf, type Span } from '#src/domain/metrics/weekday-rates.ts';
import { checkAvailable, readCommits, readLineDeltas, type GitHistoryPorts } from '#src/domain/git-metric-query.ts';

export type GitDashboardRequest = Omit<GroupQuery, 'repos'>;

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
  panels?: GitMetricPanel[];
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
  label: string;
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
  value: CommitValue;
  detailOf?: PeriodMeasure['detailOf'];
  marksPartial: boolean;
  weekdayBreakdown?: Omit<GitMetricPanel, 'kind' | 'rates'> & { count: CommitCount };
}

function summaryOfTotals(
  { key, value, detailOf, marksPartial }: Reading,
  { commits, days, partial }: PeriodTotals,
  measurement: CommitMeasurement,
): CommitSummary {
  const measure = { valueOf: value, detailOf, days: key === 'perDay' ? days : undefined };
  const { n, value: measured, noCountedDays, detail } = summarizeCommits(commits, measure, measurement);
  return {
    n,
    values: { [key]: measured },
    ...(noCountedDays ? { noCountedDays } : {}),
    ...(detail ? { detail } : {}),
    ...(marksPartial && partial ? { partial: true as const } : {}),
  };
}

function asTotal<Summary extends CommitSummary>(summary: Summary): Summary {
  return { ...summary, values: { total: summary.values['perDay'] } };
}

function metricOf(
  reading: Reading,
  { periods, whole, period }: Buckets<PeriodTotals>,
  measurement: CommitMeasurement,
): Omit<GitDashboardMetric, 'presentation' | 'chart' | 'view'> {
  const { id, unit, key } = reading;
  const { rows, singleValue, trend } = seriesOf({
    buckets: periods,
    whole,
    summarize: (totals: PeriodTotals) => summaryOfTotals(reading, totals, measurement),
    statistic: key,
    period,
  });
  const isRate = key === 'perDay';
  const shown = <Summary extends CommitSummary>(summary: Summary): Summary => (isRate ? asTotal(summary) : summary);
  const statistics: Statistic[] = [isRate ? 'total' : key];
  return { id, unit, statistics, rows: rows.map(shown), singleValue: shown(singleValue), trend };
}

function weekdayBreakdownOfReading(
  { unit: countUnit, dailyRate: rate }: SummedCommitMetric,
  { presentation: { name: title }, value: count }: { presentation: { name: string }; value: CommitCount },
) {
  return { title, unit: rate.unit, countUnit, count };
}

function totalAndRateOf(definition: SummedCommitMetric): { total: Reading; rate: Reading }[] {
  const { unit, dailyRate: rate, readsAgents = false } = definition;
  const shared = { chart: chartOf(definition), readsAgents, marksPartial: true };
  return readingsOf(definition).map((reading) => ({
    total: {
      ...shared,
      weekdayBreakdown: weekdayBreakdownOfReading(definition, reading),
      id: reading.id,
      unit,
      presentation: reading.presentation,
      key: 'total',
      value: reading.value,
    },
    rate: {
      ...shared,
      weekdayBreakdown: weekdayBreakdownOfReading(definition, reading),
      id: reading.dailyRateId,
      unit: rate.unit,
      presentation: reading.dailyRatePresentation,
      key: 'perDay',
      value: reading.value,
    },
  }));
}

function wholeRangeReadingOf(definition: CommitMetricDefinition): Reading {
  const { id, unit, presentation, statistics, view, value, detail, readsAgents = false } = definition;
  return {
    id,
    unit,
    presentation,
    view,
    readsAgents,
    key: statistics[0],
    value,
    detailOf: detail,
    marksPartial: false,
  };
}

function weekdayPanelsOf({ weekdayBreakdown: breakdown }: Reading, commits: CommitActivity[], span: Span) {
  if (!breakdown) return {};
  const { count, ...described } = breakdown;
  const rates = weekdayRatesOf(count, commits, span);
  const panels: GitMetricPanel[] = [{ kind: 'weekday-rates', ...described, rates }];
  return { panels };
}

function metricsOf(buckets: Buckets<PeriodTotals>, measurement: CommitMeasurement, span: Span): GitDashboardMetric[] {
  const summed = commitMetrics.flatMap((definition) => (definition.dailyRate ? totalAndRateOf(definition) : []));
  const others = commitMetrics.filter((definition) => !definition.dailyRate).map(wholeRangeReadingOf);
  const readings = [...summed.map(({ total }) => total), ...summed.map(({ rate }) => rate), ...others];
  return readings.map((reading) => ({
    ...metricOf(reading, buckets, measurement),
    presentation: presentationOf(reading.presentation, measurement.agents.onlyAuthor),
    ...(reading.chart ? { chart: reading.chart } : {}),
    ...(reading.view ? { view: reading.view } : {}),
    ...(reading.readsAgents ? { options: { onlyAuthor: measurement.agents.onlyAuthor } } : {}),
    ...weekdayPanelsOf(reading, buckets.whole.commits, span),
  }));
}

function allMetricsOf(
  buckets: Buckets<PeriodTotals>,
  measurement: CommitMeasurement,
  deltas: DatedDelta[],
  span: Span,
): GitDashboardMetric[] {
  return [
    ...metricsOf(buckets, measurement, span),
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
    label: bucket.label,
    covers: bucket.covers,
    n: bucket.items.length,
    commits: bucket.items,
    inProgress: bucket.inProgress,
    partial: !bucket.whole,
    days: countedDays(bucket.span, today, bucketing.calendar),
  }));
}

function wholeOf(period: string, covers: DateRange, commits: CommitActivity[], days: number): PeriodTotals {
  return { label: period, covers, n: commits.length, commits, inProgress: false, partial: false, days };
}

export async function queryGitDashboard(
  ports: GitHistoryPorts,
  request: GitDashboardRequest,
  now: Date,
): Promise<GitDashboard> {
  const { range, bucketing, today, timeZone } = resolvePeriods(request, ports.publicHolidays, now, true);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const [{ commits, shallowNotes }, { deltas }] = await Promise.all([
    readCommits(ports.history, repositories, range, timeZone),
    readLineDeltas(ports.history, repositories, timeZone),
  ]);
  const periods = periodsOf(bucketing, commits, now, today);
  const { period } = bucketing;
  const measurement = { agents: await agentRuleOf(ports.agentList, request.options) };
  const whole = wholeOf(period, range, commits, countedDays(range, today, bucketing.calendar));
  const span = { range, today, calendar: bucketing.calendar };
  return {
    period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    metrics: allMetricsOf({ periods, whole, period }, measurement, deltas, span),
    panels: panelsOf(shallowNotes, periods, whole),
    emptyMessage: EMPTY_MESSAGE,
  };
}
