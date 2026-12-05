import { trendOf, type Trend } from './trend.js';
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
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import { definitionsOf, type MetricDefinition } from '../../metrics/registry.js';
import { distributionOf, type Distribution } from '../../metrics/distribution.js';

export interface DashboardRequest {
  family: string;
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

export interface DashboardRow extends SampleSummary {
  period: string;
  inProgress?: true;
}

export interface DashboardMetric {
  id: string;
  unit?: string;
  rows: DashboardRow[];
  singleValue: SampleSummary;
  trend: Trend;
  distribution?: Distribution;
}

export interface Dashboard {
  period: string;
  range: DateRange;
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
  selected: Sample;
  workSchedule: WorkSchedule | undefined;
}

function dashboardSummaryOf(definition: MetricDefinition, sample: Sample, pools: Pools): SampleSummary {
  return summaryOf(definition, sample, definition.statistics, pools.workSchedule);
}

function metricOf(definition: MetricDefinition, pools: Pools, now: Date): DashboardMetric {
  const rows = bucketsOf(pools, pools.selected.pullRequests, now).map((bucket) => {
    const sample = { pullRequests: bucket.pullRequests, coverage: pools.history.coverageOf(bucket.span) };
    const row: DashboardRow = { period: bucket.label, ...dashboardSummaryOf(definition, sample, pools) };
    return bucket.inProgress ? { ...row, inProgress: true as const } : row;
  });
  const singleValue = dashboardSummaryOf(definition, pools.selected, pools);
  const trend = trendOf(rows, definition.statistics[0], pools.period);
  return {
    id: definition.id,
    ...(definition.unit ? { unit: definition.unit } : {}),
    rows,
    singleValue,
    trend,
    ...(definition.distribution ? { distribution: rangeDistributionOf(definition.distribution, pools) } : {}),
  };
}

function rangeDistributionOf(measure: NonNullable<MetricDefinition['distribution']>, { selected, workSchedule }: Pools): Distribution {
  return distributionOf(
    selected.pullRequests.map((pullRequest) => measure(pullRequest, workSchedule)),
    selected.coverage,
  );
}

interface LoadPlan {
  request: DashboardRequest;
  range: DateRange;
  history: SelectedHistory;
}

async function loadPools({ request, range, history }: LoadPlan, onProgress: ProgressListener): Promise<Pools> {
  const onMonthFetched = trackMonths(history.utcDatesOf(range), history.reads, onProgress);
  const selected = { pullRequests: await history.pullRequestsIn(range, onMonthFetched), coverage: history.coverageOf(range) };
  return { period: request.period, range, history, selected, workSchedule: request.workSchedule };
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
  const history = await selectedHistoryOf(ports, timeZone);
  const pools = await loadPools({ request, range, history }, onProgress);
  const metrics = definitions.map((definition) => metricOf(definition, pools, now));
  return {
    period: request.period,
    range,
    n: pools.selected.pullRequests.length,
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
