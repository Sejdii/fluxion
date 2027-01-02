import type { PullRequestMetricResult, PullRequestMetricRow } from '#src/domain/metrics/pull-request-result.ts';
import { brokenDownOf, partsFieldOf, type Attribution } from '#src/domain/metrics/repository-parts.ts';
import { selectedHistoryOf, type SelectedHistory } from '#src/domain/repositories/selected-history.ts';
import { DamagedEntryLog, type DamagedEntries } from '#src/domain/local-cache/damaged-entries.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import { agentRuleOf } from '#src/domain/agent-rule.ts';
import { pullRequestSummaryOf } from '#src/domain/metrics/pull-request-summary.ts';
import {
  UsageError,
  OVERALL_LABEL,
  bucketsOf,
  breakdownFieldOf,
  checkBreakdown,
  type PeriodBucket,
  resolvePeriods,
  type DateRange,
  type Sprint,
  type WorkSchedule,
} from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import type { LocatedPullRequest } from '#src/domain/repositories/pooled-reads.ts';
import { checkOptions } from '@fluxion/insight';
import { type MetricOptions } from '#src/domain/metrics/metric-option.ts';
import { findMetric, infosOf, listMetricsOf, statisticsOf } from '#src/domain/metrics/registry.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PullRequestMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { wholeRangeReadingOf, type WholeRangeReading } from '#src/domain/features/query-metric/whole-range-reading.ts';
import type { Statistic } from '@fluxion/insight';

export interface MetricRequest {
  family: string;
  metric: string;
  statistic: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
  byRepository?: boolean | undefined;
}

type Selection =
  | { definition: PullRequestMetricDefinition; statistic: Statistic }
  | { definition: PullRequestMetricDefinition; reading: WholeRangeReading };

function unsupportedStatistic(definition: PullRequestMetricDefinition, statistic: string): UsageError {
  return new UsageError(
    `Metric "${definition.id}" does not support statistic "${statistic}". Allowed: ${statisticsOf(definition).join(', ')}`,
  );
}

function definitionFor(request: MetricRequest): PullRequestMetricDefinition {
  const definition = findMetric(request.family, request.metric);
  if (!definition) {
    const available = listMetricsOf(request.family)
      .map((metric) => metric.id)
      .join(', ');
    throw new UsageError(`Unknown metric "${request.metric}" for family "${request.family}". Available: ${available}`);
  }
  const family = infosOf(request.family);
  checkOptions({ family, metric: definition, options: request.options });
  checkBreakdown(definition, request);
  return definition;
}

function selectionFor(request: MetricRequest): Selection {
  const definition = definitionFor(request);
  const reading = wholeRangeReadingOf(definition, request.statistic);
  if (reading) {
    if (request.period !== OVERALL_LABEL) {
      throw new UsageError(
        `Statistic "${request.statistic}" works only with the "${OVERALL_LABEL}" period, got "${request.period}"`,
      );
    }
    return { definition, reading };
  }
  const statistic = definition.statistics.find((supported) => supported === request.statistic);
  if (!statistic) throw unsupportedStatistic(definition, request.statistic);
  return { definition, statistic };
}

interface Calculation {
  definition: PullRequestMetricDefinition;
  statistic: Statistic;
  measurement: Measurement;
  history: SelectedHistory;
  attribution: Attribution | undefined;
}

function rowOf(
  { definition, statistic, measurement, history, attribution }: Calculation,
  bucket: PeriodBucket<PullRequestActivity>,
): PullRequestMetricRow {
  const sample = { pullRequests: bucket.items, coverage: history.coverageOfPeriod(bucket) };
  const { n, values, ...flags } = pullRequestSummaryOf(definition, sample, [statistic], measurement);
  const hasNoParts = definition.panelOnly || sample.coverage.noCountedDays;
  const parts = hasNoParts ? {} : partsFieldOf(definition, bucket.items, attribution);
  const row: PullRequestMetricRow = { period: bucket.label, n, value: values[statistic], ...flags, ...parts };
  return bucket.inProgress ? { ...row, inProgress: true as const } : row;
}

function attributionOf(
  repositories: Attribution['repositories'],
  located: LocatedPullRequest[],
  measurement: Measurement,
): Attribution {
  const currentRepositories = new Map(located.map(({ pullRequest, current }) => [pullRequest, current]));
  return { repositories, currentRepositories, measurement };
}

const mergedAt = ({ mergedAt }: PullRequestActivity): string => mergedAt;

interface Facts {
  definition: PullRequestMetricDefinition;
  request: MetricRequest;
  range: DateRange;
  history: SelectedHistory;
  damaged: DamagedEntries[];
  repositories: Attribution['repositories'] | undefined;
}

function contextOf({ definition, request, range, history, damaged, repositories }: Facts) {
  return {
    range,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(history.migration ? { migration: history.migration } : {}),
    ...(damaged.length > 0 ? { damaged } : {}),
    ...breakdownFieldOf(repositories),
  };
}

export async function queryMetric(
  ports: MetricPorts,
  request: MetricRequest,
  now: Date,
): Promise<PullRequestMetricResult> {
  const selection = selectionFor(request);
  const { definition } = selection;
  const { range, bucketing, timeZone } = resolvePeriods(request, ports.publicHolidays, now, false);
  const history = await selectedHistoryOf(ports, timeZone);
  const damagedLog = new DamagedEntryLog();
  const located = await history.locatedPullRequestsIn(range, { damaged: damagedLog });
  const pullRequests = located.map(({ pullRequest }) => pullRequest);
  const repositories = request.byRepository ? brokenDownOf(history) : undefined;
  const damaged = damagedLog.take();
  const readsAgents = definition.readsAgents || ('reading' in selection && selection.reading.readsAgents);
  const agents = await agentRuleOf(readsAgents ? ports.agentList : undefined, request.options);
  const measurement = { calendar: bucketing.calendar, agents };
  const facts = { definition, request, range, history, damaged, repositories };
  const context = contextOf(facts);
  if ('reading' in selection) {
    const sample = { pullRequests, coverage: history.coverageOf(range) };
    return { ...context, rows: [], ...selection.reading.read(sample, measurement) };
  }
  const attribution = repositories && attributionOf(repositories, located, measurement);
  const calculation = { definition, statistic: selection.statistic, measurement, history, attribution };
  return { ...context, rows: bucketsOf(bucketing, pullRequests, now, mergedAt).map((b) => rowOf(calculation, b)) };
}
