import {
  presentationOf,
  type GroupResult,
  type MetricOptions,
  type Presentation,
  scheduleFactsOf,
  brokenDownRepositoriesOf,
  groupedIntoOther,
  breakdownFieldOf,
  type BrokenDownRepository,
  type Repository,
  type RepositoryBreakdown,
} from '@fluxion/insight';
import { agentRuleOf } from '#src/domain/metrics/agent-commits.ts';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import { type DateRange, DAY_PERIOD_MAX_MONTHS, resolvePeriods, type GroupQuery, seriesOf } from '@fluxion/insight';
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
import type { PooledDelta } from '#src/domain/metrics/total-lines.ts';
import type { GitMetricPanel } from '#src/domain/metrics/metric-panels.ts';
import { weekdayRatesOf, type Span } from '#src/domain/metrics/weekday-rates.ts';
import { bucketsFor, type PeriodTotals } from '#src/domain/metrics/period-totals.ts';
import { brokenDownBy, repositoryPartsOf } from '#src/domain/metrics/repository-parts.ts';
import type { PooledCommit } from '#src/domain/pooled-git-reads.ts';
import { checkAvailable, type GitHistoryPorts } from '#src/domain/git-metric-query.ts';
import { readCommits, readLineDeltas } from '#src/domain/pooled-git-reads.ts';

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
  breakdown?: RepositoryBreakdown;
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
  brokenDown?: readonly BrokenDownRepository[] | undefined;
  weekdayBreakdown?: Omit<GitMetricPanel, 'kind' | 'rates'> & { count: CommitCount };
}

function summaryOfTotals(
  { key, value, detailOf, marksPartial, brokenDown }: Reading,
  { commits, days, partial }: PeriodTotals,
  measurement: CommitMeasurement,
): CommitSummary {
  const measure = { valueOf: value, detailOf, days: key === 'perDay' ? days : undefined };
  const { n, value: measured, noCountedDays, detail } = summarizeCommits(commits, measure, measurement);
  const parts = repositoryPartsOf(brokenDown, commits, measure, measurement);
  return {
    n,
    values: { [key]: measured },
    ...(parts ? { parts } : {}),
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

function sharedOf(definition: SummedCommitMetric, repositories: readonly BrokenDownRepository[]) {
  const { readsAgents = false } = definition;
  const brokenDown = brokenDownBy(definition, repositories);
  return { chart: chartOf(definition), readsAgents, marksPartial: true, brokenDown };
}

function totalAndRateOf(
  definition: SummedCommitMetric,
  repositories: readonly BrokenDownRepository[],
): { total: Reading; rate: Reading }[] {
  const { unit, dailyRate: rate } = definition;
  const shared = sharedOf(definition, repositories);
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

function wholeRangeReadingOf(
  definition: CommitMetricDefinition,
  repositories: readonly BrokenDownRepository[],
): Reading {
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
    brokenDown: brokenDownBy(definition, repositories),
  };
}

function weekdayPanelsOf({ weekdayBreakdown: breakdown }: Reading, commits: CommitActivity[], span: Span) {
  if (!breakdown) return {};
  const { count, ...described } = breakdown;
  const rates = weekdayRatesOf(count, commits, span);
  const panels: GitMetricPanel[] = [{ kind: 'weekday-rates', ...described, rates }];
  return { panels };
}

interface Reported {
  measurement: CommitMeasurement;
  repositories: readonly BrokenDownRepository[];
  span: Span;
}

function metricsOf(
  buckets: Buckets<PeriodTotals>,
  { measurement, repositories, span }: Reported,
): GitDashboardMetric[] {
  const summed = commitMetrics.flatMap((definition) =>
    definition.dailyRate ? totalAndRateOf(definition, repositories) : [],
  );
  const others = commitMetrics
    .filter((definition) => !definition.dailyRate)
    .map((definition) => wholeRangeReadingOf(definition, repositories));
  const readings = [...summed.map(({ total }) => total), ...summed.map(({ rate }) => rate), ...others];
  return readings.map((reading) => ({
    ...metricOf(reading, buckets, measurement),
    presentation: presentationOf(reading.presentation, measurement.agents.onlyAuthor),
    ...(reading.chart ? { chart: reading.chart } : {}),
    ...breakdownFieldOf(reading.brokenDown),
    ...(reading.view ? { view: reading.view } : {}),
    ...(reading.readsAgents ? { options: { onlyAuthor: measurement.agents.onlyAuthor } } : {}),
    ...weekdayPanelsOf(reading, buckets.whole.commits, span),
  }));
}

function allMetricsOf(buckets: Buckets<PeriodTotals>, reported: Reported, deltas: PooledDelta[]): GitDashboardMetric[] {
  return [
    ...metricsOf(buckets, reported),
    ...sizeMetrics.map((definition) => sizeMetricOf(definition, buckets, deltas, reported.repositories)),
  ];
}

function noRateNoticeOf(periods: PeriodTotals[], whole: PeriodTotals): NoticePanel[] {
  if (whole.days === 0) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_RANGE }];
  if (periods.some(({ days }) => days === 0)) return [{ kind: 'notice', tone: 'info', text: NO_RATE_IN_PERIODS }];
  return [];
}

function panelsOf(shallowNotes: ShallowNote[], { periods, whole }: Buckets<PeriodTotals>): NoticePanel[] {
  const shallow = shallowNotes.map(({ text }): NoticePanel => ({ kind: 'notice', tone: 'warning', text }));
  return [...shallow, ...noRateNoticeOf(periods, whole)];
}

function rankedByCommits(repositories: readonly Repository[], commits: readonly PooledCommit[]) {
  const committedIn = commits.map(({ repositoryPath }) => repositoryPath);
  return groupedIntoOther(brokenDownRepositoriesOf(repositories), committedIn);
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
  const buckets = bucketsFor({ bucketing, range, today }, commits, now);
  const span = { range, today, calendar: bucketing.calendar };
  const measurement = { agents: await agentRuleOf(ports.agentList, request.options) };
  const reported = { measurement, repositories: rankedByCommits(repositories, commits), span };
  return {
    period: bucketing.period,
    range,
    n: commits.length,
    fetchedAt: now.toISOString(),
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(({ name }) => name),
    ...scheduleFactsOf(bucketing.calendar),
    metrics: allMetricsOf(buckets, reported, deltas),
    panels: panelsOf(shallowNotes, buckets),
    emptyMessage: EMPTY_MESSAGE,
  };
}
