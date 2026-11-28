import { changesOf, type Change, type ChangeStatistic } from './change.js';
import { comparisonSkipOf, type ComparisonMode, type ComparisonSkip } from './comparison.js';
import { countMergedAcross, pooledPullRequests } from '../../repositories/pooled-reads.js';
import { trackMonths, type ProgressListener } from './dashboard-progress.js';
import type { DashboardSummary } from './dashboard-summary.js';
import { isLowSample, LOW_SAMPLE_THRESHOLD } from '../../metrics/low-sample.js';
import { coverageOf, type Coverage } from '../../repositories/migration-coverage.js';
import { resolveHistories, type MigrationFacts, type RepositoryHistory } from '../../repositories/migration.js';
import { UsageError } from '../../errors.js';
import { bucketsOf, checkPeriod } from '../../calendar/periods.js';
import { displayName, type PullRequestActivity, type PullRequestSource } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import type { MetricPorts } from '../../metric-ports.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, previousRangeOf, resolveRange } from '../../calendar/range.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import { definitionsOf, type MetricDefinition } from '../../metrics/registry.js';
import type { Statistic } from '../../metrics/statistics.js';
import { findOnOneHost } from '../../repositories/hosts.js';

export interface DashboardRequest {
  family: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  compare?: ComparisonMode | undefined;
  largeLoadThreshold?: number | undefined;
}

export interface DashboardRow extends DashboardSummary {
  period: string;
  inProgress?: true;
}

export interface DashboardMetric {
  id: string;
  unit?: string;
  rows: DashboardRow[];
  tiles: { current: DashboardSummary; previous: DashboardSummary | ComparisonSkip; changes: Partial<Record<ChangeStatistic, Change>> };
}

export interface Dashboard {
  range: DateRange;
  previousRange: DateRange;
  n: number;
  fetchedAt: string;
  lowSampleThreshold: number;
  dayPeriodMaxMonths: number;
  repositories: string[];
  workSchedule?: WorkSchedule;
  migration?: MigrationFacts;
  metrics: DashboardMetric[];
}

interface Sample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

function summaryOf(definition: MetricDefinition, { pullRequests, coverage }: Sample, schedule: WorkSchedule | undefined): DashboardSummary {
  const n = pullRequests.length;
  const valueOf = (statistic: Statistic): number | null => (coverage.noCountedDays ? null : definition.calculate(pullRequests, statistic, schedule));
  const values = Object.fromEntries(definition.statistics.map((statistic) => [statistic, valueOf(statistic)]));
  const lowSample = definition.perPullRequest && isLowSample(n) && !coverage.noCountedDays;
  return { n, values, ...(lowSample ? { lowSample: true as const } : {}), ...coverage };
}

interface Pools {
  period: string;
  range: DateRange;
  histories: RepositoryHistory[];
  current: Sample;
  previous: Sample | ComparisonSkip;
  gapInComparison: boolean;
  workSchedule: WorkSchedule | undefined;
}

function tilesOf(definition: MetricDefinition, pools: Pools): DashboardMetric['tiles'] {
  const previous = 'pullRequests' in pools.previous ? summaryOf(definition, pools.previous, pools.workSchedule) : pools.previous;
  const current = summaryOf(definition, pools.current, pools.workSchedule);
  const changes = changesOf(definition.statistics, { current, previous, gapDays: pools.gapInComparison });
  return { current, previous, changes };
}

function metricOf(definition: MetricDefinition, pools: Pools, now: Date): DashboardMetric {
  const rows = bucketsOf(pools.period, pools.range, pools.current.pullRequests, now).map((bucket) => {
    const sample = { pullRequests: bucket.pullRequests, coverage: coverageOf(pools.histories, bucket.span) };
    const row: DashboardRow = { period: bucket.label, ...summaryOf(definition, sample, pools.workSchedule) };
    return bucket.inProgress ? { ...row, inProgress: true as const } : row;
  });
  const tiles = tilesOf(definition, pools);
  return definition.unit ? { id: definition.id, unit: definition.unit, rows, tiles } : { id: definition.id, rows, tiles };
}

interface LoadPlan {
  request: DashboardRequest;
  range: DateRange;
  previousRange: DateRange;
  histories: RepositoryHistory[];
}

async function loadPools(source: PullRequestSource, { request, range, previousRange, histories }: LoadPlan, onProgress: ProgressListener): Promise<Pools> {
  const skip = await comparisonSkipOf(request.compare ?? 'auto', () => countMergedAcross(source, histories, range), request.largeLoadThreshold);
  const onMonthFetched = trackMonths(skip ? [range] : [range, previousRange], histories, onProgress);
  const sampleOf = async (dates: DateRange): Promise<Sample> => ({
    pullRequests: await pooledPullRequests(source, histories, dates, onMonthFetched),
    coverage: coverageOf(histories, dates),
  });
  const current = await sampleOf(range);
  const previous = skip ?? (await sampleOf(previousRange));
  const gapInComparison = [range, previousRange].some((dates) => coverageOf(histories, dates).partial);
  return { period: request.period, range, histories, current, previous, gapInComparison, workSchedule: request.workSchedule };
}

export async function queryDashboard(ports: MetricPorts, request: DashboardRequest, now: Date, onProgress: ProgressListener = () => undefined): Promise<Dashboard> {
  const definitions = definitionsOf(request.family);
  if (definitions.length === 0) throw new UsageError(`Unknown family "${request.family}"`);
  checkPeriod(request.period);
  const range = resolveRange(request.period, request.since, request.until, now);
  if (request.period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const previousRange = previousRangeOf(range);
  const repositories = await findOnOneHost(ports.repositories, ports.migrations);
  const { histories, facts } = await resolveHistories(ports.pullRequests, repositories, ports.migrations);
  const pools = await loadPools(ports.pullRequests, { request, range, previousRange, histories }, onProgress);
  const metrics = definitions.map((definition) => metricOf(definition, pools, now));
  return {
    range,
    previousRange,
    n: pools.current.pullRequests.length,
    fetchedAt: now.toISOString(),
    lowSampleThreshold: LOW_SAMPLE_THRESHOLD,
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: repositories.map(displayName),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(facts ? { migration: facts } : {}),
    metrics,
  };
}

export interface RepositoryOption {
  path: string;
  name: string;
  host: string;
}
