import { trendOf, type Trend } from '../../metrics/trend.js';
import { selectedHistoryOf, type SelectedHistory } from '../../repositories/selected-history.js';
import { trackMonths, type ProgressListener } from './dashboard-progress.js';
import { summaryOf, type Sample, type SampleSummary } from '../../metrics/sample-summary.js';
import { LOW_SAMPLE_THRESHOLD } from '../../metrics/low-sample.js';
import type { MigrationFacts } from '../../repositories/migration.js';
import { DamagedEntryLog, type DamagedEntries } from '../../caching/damaged-entries.js';
import { bucketsOf, type PeriodBucket } from '../../calendar/periods.js';
import { displayName, type PullRequestActivity, type RepositoryRef } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { agentRuleOf } from '../../agent-rule.js';
import type { AgentRule } from '../../metrics/agent-prs.js';
import { declares } from '../../metrics/metric-option.js';
import type { Measurement } from '../../metrics/measurement.js';
import type { MetricPorts } from '../../metric-ports.js';
import { DAY_PERIOD_MAX_MONTHS, type QueryPeriod } from '../../calendar/range.js';
import { resolvePeriods } from '../../calendar/resolve-periods.js';
import type { WorkSchedule } from '../../calendar/work-schedule.js';
import type { Sprint } from '../../calendar/sprint.js';
import type { MetricOptions } from '../../metrics/metric-option.js';
import { definitionsOf } from '../../metrics/registry.js';
import type {
  PanelMetricDefinition,
  PullRequestMetricDefinition,
  ShownPullRequestMetric,
} from '../../metrics/definitions/types.js';
import type { MetricChart } from '../../metrics/metric-chart.js';
import type { ViewKind } from '../../metrics/view-kind.js';
import { presentationOf, type MetricPresentation } from '../../metrics/presentation.js';
import { sampleDistributionOf, type Distribution } from '../../metrics/distribution.js';
import { reviewTimeMapOf, type ReviewTimeMap } from '../../metrics/review-time-map.js';
import { commentedPrsOf, type CommentedPrs } from '../../metrics/commented-prs-panel.js';
import { calendarHeatmapOf as calendarHeatmapFor, type CalendarHeatmap } from '../../metrics/calendar-heatmap.js';
import { weeklyHeatmapOf, type WeeklyHeatmap } from '../../metrics/weekly-heatmap.js';
import type { LocalCacheReader } from '../../caching/local-cache.js';
import { localCacheCoverageOf, type LocalCacheCoverage } from './local-cache-coverage.js';

export interface DashboardPorts extends MetricPorts {
  localCache: LocalCacheReader;
}

export interface DashboardRequest {
  family: string;
  period: string;
  fitPeriod?: boolean | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
}

export interface DashboardRow extends SampleSummary, DateRange {
  period: string;
  inProgress?: true;
}

export interface DashboardMetric {
  id: string;
  unit?: string;
  presentation: MetricPresentation;
  chart?: MetricChart;
  view?: ViewKind;
  rows: DashboardRow[];
  singleValue: SampleSummary;
  trend: Trend;
  distribution?: Distribution;
  weeklyHeatmap?: WeeklyHeatmap;
  calendarHeatmap?: CalendarHeatmap;
  reviewTimeMap?: ReviewTimeMap;
  sharePanel?: CommentedPrs;
  onlyAuthor?: boolean;
  includeAgents?: boolean;
}

export interface Dashboard {
  period: QueryPeriod;
  range: DateRange;
  n: number;
  fetchedAt: string;
  lowSampleThreshold: number;
  dayPeriodMaxMonths: number;
  repositories: string[];
  workSchedule?: WorkSchedule;
  migration?: MigrationFacts;
  damaged?: DamagedEntries[];
  localCache?: LocalCacheCoverage;
  metrics: DashboardMetric[];
}

interface Pools {
  period: QueryPeriod;
  range: DateRange;
  history: SelectedHistory;
  selected: Sample;
  locations: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  workSchedule: WorkSchedule | undefined;
  sprint: Sprint | undefined;
  damaged: DamagedEntries[];
  agents: AgentRule;
}

function dashboardSummaryOf(definition: PullRequestMetricDefinition, sample: Sample, pools: Pools): SampleSummary {
  return summaryOf(definition, sample, definition.statistics, measurementOf(pools));
}

function measurementOf({ workSchedule, agents }: Pools): Measurement {
  return { schedule: workSchedule, agents };
}

function metricOf(definition: ShownPullRequestMetric, pools: Pools, now: Date): DashboardMetric {
  const buckets = bucketsOf(pools, pools.selected.pullRequests, now, (pullRequest) => pullRequest.mergedAt);
  const rows = buckets.map((bucket) => {
    const sample = { pullRequests: bucket.items, coverage: pools.history.coverageOf(bucket.span) };
    const row: DashboardRow = {
      period: bucket.label,
      ...bucket.covers,
      ...dashboardSummaryOf(definition, sample, pools),
    };
    return bucket.inProgress ? { ...row, inProgress: true as const } : row;
  });
  const singleValue = dashboardSummaryOf(definition, pools.selected, pools);
  const trend = trendOf(rows, definition.statistics[0], pools.period);
  return {
    id: definition.id,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(definition.view ? { view: definition.view } : {}),
    presentation: presentationOf(definition.presentation, pools.agents.onlyAuthor),
    rows,
    singleValue,
    trend,
    ...panelsOf(definition, buckets, pools, now),
    ...(definition.tally ? { onlyAuthor: pools.agents.onlyAuthor } : {}),
    ...(declares(definition, 'includeAgents') ? { includeAgents: pools.agents.includeAgents } : {}),
  };
}

function panelsOf(
  definition: ShownPullRequestMetric,
  buckets: PeriodBucket<PullRequestActivity>[],
  pools: Pools,
  now: Date,
) {
  return {
    ...(definition.distribution
      ? { distribution: sampleDistributionOf(definition.distribution, pools.selected, measurementOf(pools)) }
      : {}),
    ...(definition.weeklyHeatmap
      ? { weeklyHeatmap: weeklyHeatmapOf(pools.selected.pullRequests, pools.workSchedule) }
      : {}),
    ...(definition.calendarHeatmap ? { calendarHeatmap: calendarHeatmapOf(pools, now) } : {}),
    ...(definition.reviewTimeMap
      ? { reviewTimeMap: reviewTimeMapOf({ buckets, locations: pools.locations, measurement: measurementOf(pools) }) }
      : {}),
    ...(definition.accompanyingPanel
      ? { sharePanel: commentedPrsPanelOf(definition.accompanyingPanel, buckets, pools) }
      : {}),
  };
}

function calendarHeatmapOf(pools: Pools, now: Date): CalendarHeatmap {
  return calendarHeatmapFor({
    pullRequests: pools.selected.pullRequests,
    range: pools.range,
    now,
    schedule: pools.workSchedule,
  });
}

function commentedPrsPanelOf(
  definition: PanelMetricDefinition,
  buckets: PeriodBucket<PullRequestActivity>[],
  pools: Pools,
): CommentedPrs {
  return commentedPrsOf({
    definition,
    buckets,
    selected: pools.selected,
    coverageOf: (span) => pools.history.coverageOf(span),
    period: pools.period,
    measurement: measurementOf(pools),
  });
}

interface LoadPlan {
  request: DashboardRequest;
  period: QueryPeriod;
  range: DateRange;
  history: SelectedHistory;
  agents: AgentRule;
}

async function loadPools(
  { request, period, range, history, agents }: LoadPlan,
  onProgress: ProgressListener,
): Promise<Pools> {
  const damagedLog = new DamagedEntryLog();
  const onMonthFetched = trackMonths(history.utcDatesOf(range), history.reads, onProgress);
  const located = await history.locatedPullRequestsIn(range, { onMonthFetched, damaged: damagedLog });
  const selected = {
    pullRequests: located.map(({ pullRequest }) => pullRequest),
    coverage: history.coverageOf(range),
  };
  return {
    period,
    range,
    history,
    selected,
    locations: new Map(located.map(({ pullRequest, location }) => [pullRequest, location])),
    workSchedule: request.workSchedule,
    sprint: request.sprint,
    damaged: damagedLog.take(),
    agents,
  };
}

export async function queryDashboard(
  ports: DashboardPorts,
  request: DashboardRequest,
  now: Date,
  onProgress: ProgressListener = () => undefined,
): Promise<Dashboard> {
  const definitions = definitionsOf(request.family).filter((definition) => !definition.panelOnly);
  const { range, bucketing, timeZone } = resolvePeriods(request, now, true);
  const { period } = bucketing;
  const history = await selectedHistoryOf(ports, timeZone);
  const agents = await agentRuleOf(ports.agentList, request.options);
  const pools = await loadPools({ request, period, range, history, agents }, onProgress);
  const metrics = definitions.map((definition) => metricOf(definition, pools, now));
  const localCache = await localCacheCoverageOf(ports.localCache, history, range, now);
  return {
    period,
    range,
    n: pools.selected.pullRequests.length,
    fetchedAt: now.toISOString(),
    lowSampleThreshold: LOW_SAMPLE_THRESHOLD,
    dayPeriodMaxMonths: DAY_PERIOD_MAX_MONTHS,
    repositories: history.repositories.map(displayName),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(history.migration ? { migration: history.migration } : {}),
    ...(pools.damaged.length > 0 ? { damaged: pools.damaged } : {}),
    localCache,
    metrics,
  };
}

export async function queryLocalCacheCoverage(
  ports: DashboardPorts,
  request: DashboardRequest,
  now: Date,
): Promise<LocalCacheCoverage> {
  const { range, timeZone } = resolvePeriods(request, now, true);
  return localCacheCoverageOf(ports.localCache, await selectedHistoryOf(ports, timeZone), range, now);
}
