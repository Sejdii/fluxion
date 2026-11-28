import { pooledPullRequests } from '../../repositories/pooled-reads.js';
import type { MetricPorts } from '../../repositories/ports.js';
import { coverageOf, type Coverage } from '../../repositories/migration-coverage.js';
import { resolveHistories, type MigrationFacts, type RepositoryHistory } from '../../repositories/migration.js';
import { isLowSample } from '../../metrics/low-sample.js';
import { UsageError } from '../../errors.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, checkPeriod, type PeriodBucket } from '../../calendar/periods.js';
import { resolveRange } from '../../calendar/range.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import { findMetric, listMetricsOf, type MetricDefinition } from '../../metrics/registry.js';
import { findOnOneHost } from '../../repositories/hosts.js';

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
}

function definitionFor(request: MetricRequest): MetricDefinition {
  const definition = findMetric(request.family, request.metric);
  if (!definition) {
    const available = listMetricsOf(request.family)
      .map((metric) => metric.id)
      .join(', ');
    throw new UsageError(`Unknown metric "${request.metric}" for family "${request.family}". Available: ${available}`);
  }
  if (!definition.statistics.includes(request.statistic)) {
    throw new UsageError(
      `Metric "${definition.id}" does not support statistic "${request.statistic}". Allowed: ${definition.statistics.join(', ')}`,
    );
  }
  return definition;
}

interface Calculation {
  definition: MetricDefinition;
  statistic: string;
  schedule: WorkSchedule | undefined;
  histories: RepositoryHistory[];
}

function rowOf({ definition, statistic, schedule, histories }: Calculation, bucket: PeriodBucket<PullRequestActivity>): MetricRow {
  const n = bucket.pullRequests.length;
  const coverage = coverageOf(histories, bucket.span);
  const value = coverage.noCountedDays ? null : definition.calculate(bucket.pullRequests, statistic, schedule);
  const row: MetricRow = { period: bucket.label, n, value, ...coverage };
  if (definition.perPullRequest && isLowSample(n) && !coverage.noCountedDays) row.lowSample = true;
  if (bucket.inProgress) row.inProgress = true;
  return row;
}

export async function queryMetric(ports: MetricPorts, request: MetricRequest, now: Date): Promise<MetricResult> {
  const definition = definitionFor(request);
  checkPeriod(request.period);
  const range = resolveRange(request.period, request.since, request.until, now);
  const repositories = await findOnOneHost(ports.repositories, ports.migrations);
  const { histories, facts } = await resolveHistories(ports.pullRequests, repositories, ports.migrations);
  const pullRequests = await pooledPullRequests({ source: ports.pullRequests, histories }, range);
  const calculation = { definition, statistic: request.statistic, schedule: request.workSchedule, histories };
  const rows = bucketsOf(request.period, range, pullRequests, now).map((bucket) => rowOf(calculation, bucket));
  return {
    range,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(facts ? { migration: facts } : {}),
    rows,
  };
}
