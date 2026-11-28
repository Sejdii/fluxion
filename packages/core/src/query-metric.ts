import type { ReadMonthListener } from './dashboard-progress.js';
import { coverageOf, type Coverage } from './migration-coverage.js';
import { namingFailures, resolveHistories, type LocationRead, type Migration, type MigrationFacts, type RepositoryHistory } from './migration.js';
import { overlapOf } from './read-window.js';
import { isLowSample } from './low-sample.js';
import { UsageError } from './errors.js';
import type { PullRequestActivity, PullRequestSource, DateRange, RepositoryFinder } from './pull-request-source.js';
import { bucketsOf, type PeriodBucket } from './periods.js';
import { PERIODS, resolveRange } from './range.js';
import type { WorkSchedule } from './work-schedule.js';
import { findMetric, listMetricsOf, type MetricDefinition } from './registry.js';
import { findOnOneHost } from './hosts.js';

export interface MetricPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  migrations?: Migration[];
}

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

export function checkPeriod(period: string): void {
  if (!(PERIODS as readonly string[]).includes(period)) {
    throw new UsageError(`Unsupported period "${period}". Allowed: ${PERIODS.join(', ')}`);
  }
}

interface Calculation {
  definition: MetricDefinition;
  statistic: string;
  schedule: WorkSchedule | undefined;
  histories: RepositoryHistory[];
}

function rowOf({ definition, statistic, schedule, histories }: Calculation, bucket: PeriodBucket): MetricRow {
  const n = bucket.pullRequests.length;
  const coverage = coverageOf(histories, bucket.span);
  const value = coverage.noCountedDays ? null : definition.calculate(bucket.pullRequests, statistic, schedule);
  const row: MetricRow = { period: bucket.label, n, value, ...coverage };
  if (definition.perPullRequest && isLowSample(n) && !coverage.noCountedDays) row.lowSample = true;
  if (bucket.inProgress) row.inProgress = true;
  return row;
}

interface ReadTarget {
  history: RepositoryHistory;
  read: LocationRead;
}

async function fetchRead(source: PullRequestSource, { history, read }: ReadTarget, range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const readable = overlapOf(range, read.window);
  if (!readable) return [];
  return namingFailures(history, read, () => source.mergedPullRequests(read.location, readable, (month) => onMonthFetched?.(read, month), read.window));
}

export async function pooledPullRequests(ports: { source: PullRequestSource; histories: RepositoryHistory[] }, range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const reads = ports.histories.flatMap((history) => history.reads.map((read) => ({ history, read })));
  const perRead = await Promise.all(reads.map((target) => fetchRead(ports.source, target, range, onMonthFetched)));
  return perRead.flat();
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
