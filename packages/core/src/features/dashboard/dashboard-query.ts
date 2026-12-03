import { changesOf, type Change, type ChangeStatistic } from './change.js';
import { trendOf, type Trend } from './trend.js';
import { comparisonSkipOf, type ComparisonMode, type ComparisonSkip } from './comparison.js';
import { selectedHistoryOf, type SelectedHistory } from '../../repositories/selected-history.js';
import { trackMonths, type ProgressListener } from './dashboard-progress.js';
import { summaryOf, type Sample, type SampleSummary } from '../../metrics/sample-summary.js';
import { LOW_SAMPLE_THRESHOLD } from '../../metrics/low-sample.js';
import type { MigrationFacts } from '../../repositories/migration.js';
import { UsageError } from '../../errors.js';
import { bucketsOf, checkPeriod, checkWorkingDays } from '../../calendar/periods.js';
import { displayName } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import type { MetricPorts } from '../../metric-ports.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, previousRangeOf, resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import { definitionsOf, type MetricDefinition } from '../../metrics/registry.js';

export interface DashboardRequest {
  family: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  compare?: ComparisonMode | undefined;
  largeLoadThreshold?: number | undefined;
}

export interface DashboardRow extends SampleSummary {
  period: string;
  inProgress?: true;
}

export interface DashboardMetric {
  id: string;
  unit?: string;
  rows: DashboardRow[];
  tiles: { current: SampleSummary; previous: SampleSummary | ComparisonSkip; changes: Partial<Record<ChangeStatistic, Change>> };
  trend: Trend;
}

export interface Dashboard {
  period: string;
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

interface Pools {
  period: string;
  range: DateRange;
  history: SelectedHistory;
  current: Sample;
  previous: Sample | ComparisonSkip;
  gapInComparison: boolean;
  workSchedule: WorkSchedule | undefined;
}

function dashboardSummaryOf(definition: MetricDefinition, sample: Sample, pools: Pools): SampleSummary {
  return summaryOf(definition, sample, definition.statistics, pools.workSchedule);
}

function tilesOf(definition: MetricDefinition, pools: Pools): DashboardMetric['tiles'] {
  const previous = 'pullRequests' in pools.previous ? dashboardSummaryOf(definition, pools.previous, pools) : pools.previous;
  const current = dashboardSummaryOf(definition, pools.current, pools);
  const changes = changesOf(definition.statistics, { current, previous, gapDays: pools.gapInComparison });
  return { current, previous, changes };
}

function metricOf(definition: MetricDefinition, pools: Pools, now: Date): DashboardMetric {
  const rows = bucketsOf(pools, pools.current.pullRequests, now).map((bucket) => {
    const sample = { pullRequests: bucket.pullRequests, coverage: pools.history.coverageOf(bucket.span) };
    const row: DashboardRow = { period: bucket.label, ...dashboardSummaryOf(definition, sample, pools) };
    return bucket.inProgress ? { ...row, inProgress: true as const } : row;
  });
  const tiles = tilesOf(definition, pools);
  const trend = trendOf(rows, definition.statistics[0], pools.period);
  return definition.unit ? { id: definition.id, unit: definition.unit, rows, tiles, trend } : { id: definition.id, rows, tiles, trend };
}

interface LoadPlan {
  request: DashboardRequest;
  range: DateRange;
  previousRange: DateRange;
  history: SelectedHistory;
}

async function loadPools({ request, range, previousRange, history }: LoadPlan, onProgress: ProgressListener): Promise<Pools> {
  const skip = await comparisonSkipOf(request.compare ?? 'auto', () => history.countIn(range), request.largeLoadThreshold);
  const onMonthFetched = trackMonths((skip ? [range] : [range, previousRange]).map(history.utcDatesOf), history.reads, onProgress);
  const sampleOf = async (dates: DateRange): Promise<Sample> => ({
    pullRequests: await history.pullRequestsIn(dates, onMonthFetched),
    coverage: history.coverageOf(dates),
  });
  const current = await sampleOf(range);
  const previous = skip ?? (await sampleOf(previousRange));
  const gapInComparison = [range, previousRange].some((dates) => history.coverageOf(dates).partial);
  return { period: request.period, range, history, current, previous, gapInComparison, workSchedule: request.workSchedule };
}

export async function queryDashboard(ports: MetricPorts, request: DashboardRequest, now: Date, onProgress: ProgressListener = () => undefined): Promise<Dashboard> {
  const definitions = definitionsOf(request.family);
  if (definitions.length === 0) throw new UsageError(`Unknown family "${request.family}"`);
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const range = resolveRange(request.period, request.since, request.until, calendarDateOf(now, timeZone));
  if (request.period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  checkWorkingDays({ period: request.period, range, workSchedule: request.workSchedule });
  const previousRange = previousRangeOf(range);
  const history = await selectedHistoryOf(ports, timeZone);
  const pools = await loadPools({ request, range, previousRange, history }, onProgress);
  const metrics = definitions.map((definition) => metricOf(definition, pools, now));
  return {
    period: request.period,
    range,
    previousRange,
    n: pools.current.pullRequests.length,
    fetchedAt: now.toISOString(),
    lowSampleThreshold: LOW_SAMPLE_THRESHOLD,
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: history.repositories.map(displayName),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(history.migration ? { migration: history.migration } : {}),
    metrics,
  };
}

export interface RepositoryOption {
  path: string;
  name: string;
  host: string;
}
