import type { MetricResult, MetricRow } from '../../metrics/metric-result.js';
import { selectedHistoryOf, type SelectedHistory } from '../../repositories/selected-history.js';
import { DamagedEntryLog } from '../../caching/damaged-entries.js';
import type { MetricPorts } from '../../metric-ports.js';
import { agentRuleOf } from '../../agent-rule.js';
import { summaryOf } from '../../metrics/sample-summary.js';
import { UsageError } from '../../errors.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import { OVERALL_LABEL } from '../../calendar/range.js';
import { bucketsOf, type PeriodBucket } from '../../calendar/periods.js';
import { resolvePeriods } from '../../calendar/resolve-periods.js';
import type { Sprint } from '../../calendar/sprint.js';
import type { WorkSchedule } from '../../calendar/work-schedule.js';
import { checkOptions, type MetricOptions } from '../../metrics/metric-option.js';
import { DISTRIBUTION, findMetric, infosOf, listMetricsOf, statisticsOf } from '../../metrics/registry.js';
import type { Measurement } from '../../metrics/measurement.js';
import type { PullRequestMetricDefinition } from '../../metrics/definitions/types.js';
import { sampleDistributionOf, type DistributionMeasure } from '../../metrics/distribution.js';
import type { Statistic } from '../../metrics/statistics.js';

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
}

type Selection =
  | { definition: PullRequestMetricDefinition; statistic: Statistic }
  | { definition: PullRequestMetricDefinition; measure: DistributionMeasure };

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
  return definition;
}

function selectionFor(request: MetricRequest): Selection {
  const definition = definitionFor(request);
  if (request.statistic === DISTRIBUTION && definition.distribution) {
    if (request.period !== OVERALL_LABEL) {
      throw new UsageError(
        `Statistic "${DISTRIBUTION}" works only with the "${OVERALL_LABEL}" period, got "${request.period}"`,
      );
    }
    return { definition, measure: definition.distribution };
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
}

function rowOf(
  { definition, statistic, measurement, history }: Calculation,
  bucket: PeriodBucket<PullRequestActivity>,
): MetricRow {
  const sample = { pullRequests: bucket.items, coverage: history.coverageOf(bucket.span) };
  const { n, values, ...flags } = summaryOf(definition, sample, [statistic], measurement);
  const row: MetricRow = { period: bucket.label, n, value: values[statistic], ...flags };
  return bucket.inProgress ? { ...row, inProgress: true as const } : row;
}

const mergedAt = ({ mergedAt }: PullRequestActivity): string => mergedAt;

export async function queryMetric(ports: MetricPorts, request: MetricRequest, now: Date): Promise<MetricResult> {
  const selection = selectionFor(request);
  const { definition } = selection;
  const { range, bucketing, timeZone } = resolvePeriods(request, now, false);
  const history = await selectedHistoryOf(ports, timeZone);
  const damagedLog = new DamagedEntryLog();
  const pullRequests = await history.pullRequestsIn(range, { damaged: damagedLog });
  const damaged = damagedLog.take();
  const readsAgentList = definition.tally !== undefined || definition.readsResponses === true;
  const agents = await agentRuleOf(readsAgentList ? ports.agentList : undefined, request.options);
  const measurement = { schedule: request.workSchedule, agents };
  const context = {
    range,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(history.migration ? { migration: history.migration } : {}),
    ...(damaged.length > 0 ? { damaged } : {}),
  };
  if ('measure' in selection) {
    const sample = { pullRequests, coverage: history.coverageOf(range) };
    return {
      ...context,
      rows: [],
      distribution: sampleDistributionOf(selection.measure, sample, measurement),
    };
  }
  const calculation = { definition, statistic: selection.statistic, measurement, history };
  return { ...context, rows: bucketsOf(bucketing, pullRequests, now, mergedAt).map((b) => rowOf(calculation, b)) };
}
