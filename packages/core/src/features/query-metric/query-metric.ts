import { selectedHistoryOf, type SelectedHistory } from '../../repositories/selected-history.js';
import type { MetricPorts } from '../../metric-ports.js';
import type { Coverage } from '../../repositories/migration-coverage.js';
import type { MigrationFacts } from '../../repositories/migration.js';
import { summaryOf } from '../../metrics/sample-summary.js';
import { UsageError } from '../../errors.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { OVERALL_LABEL, bucketsOf, checkPeriod, checkWorkingDays, type PeriodBucket } from '../../calendar/periods.js';
import { resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import {
  DISTRIBUTION,
  findMetric,
  listMetricsOf,
  statisticsOf,
  type MetricDefinition,
} from '../../metrics/registry.js';
import { sampleDistributionOf, type Distribution, type DistributionMeasure } from '../../metrics/distribution.js';
import type { Statistic } from '../../metrics/statistics.js';

export interface MetricRequest {
  family: string;
  metric: string;
  statistic: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

export interface MetricRow extends Coverage {
  period: string;
  n: number;
  value: number | null;
  lowSample?: true;
  inProgress?: true;
}

export interface MetricResult {
  range: DateRange;
  unit?: string;
  workSchedule?: WorkSchedule;
  migration?: MigrationFacts;
  rows: MetricRow[];
  distribution?: Distribution;
}

type Selection =
  | { definition: MetricDefinition; statistic: Statistic }
  | { definition: MetricDefinition; measure: DistributionMeasure };

function unsupportedStatistic(definition: MetricDefinition, statistic: string): UsageError {
  return new UsageError(
    `Metric "${definition.id}" does not support statistic "${statistic}". Allowed: ${statisticsOf(definition).join(', ')}`,
  );
}

function selectionFor(request: MetricRequest): Selection {
  const definition = findMetric(request.family, request.metric);
  if (!definition) {
    const available = listMetricsOf(request.family)
      .map((metric) => metric.id)
      .join(', ');
    throw new UsageError(`Unknown metric "${request.metric}" for family "${request.family}". Available: ${available}`);
  }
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
  definition: MetricDefinition;
  statistic: Statistic;
  schedule: WorkSchedule | undefined;
  history: SelectedHistory;
}

function rowOf(
  { definition, statistic, schedule, history }: Calculation,
  bucket: PeriodBucket<PullRequestActivity>,
): MetricRow {
  const sample = { pullRequests: bucket.pullRequests, coverage: history.coverageOf(bucket.span) };
  const { n, values, ...flags } = summaryOf(definition, sample, [statistic], schedule);
  const row: MetricRow = { period: bucket.label, n, value: values[statistic], ...flags };
  return bucket.inProgress ? { ...row, inProgress: true as const } : row;
}

export async function queryMetric(ports: MetricPorts, request: MetricRequest, now: Date): Promise<MetricResult> {
  const selection = selectionFor(request);
  const { definition } = selection;
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const range = resolveRange(request.period, request.since, request.until, calendarDateOf(now, timeZone));
  const bucketing = { period: request.period, range, workSchedule: request.workSchedule };
  checkWorkingDays(bucketing);
  const history = await selectedHistoryOf(ports, timeZone);
  const pullRequests = await history.pullRequestsIn(range);
  const context = {
    range,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(history.migration ? { migration: history.migration } : {}),
  };
  if ('measure' in selection) {
    const sample = { pullRequests, coverage: history.coverageOf(range) };
    return {
      ...context,
      rows: [],
      distribution: sampleDistributionOf(selection.measure, sample, request.workSchedule),
    };
  }
  const calculation = { definition, statistic: selection.statistic, schedule: request.workSchedule, history };
  return { ...context, rows: bucketsOf(bucketing, pullRequests, now).map((bucket) => rowOf(calculation, bucket)) };
}
