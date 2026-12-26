import type { GroupMetric, GroupResult, GroupRow } from '../../group-result.js';
import { trendOf } from '../../insight/trend.js';
import { selectedHistoryOf, type SelectedHistory } from '../../repositories/selected-history.js';
import { trackMonths, type ProgressListener } from './dashboard-progress.js';
import { pullRequestSummaryOf, type PullRequestSummary, type Sample } from '../../metrics/pull-request-summary.js';
import { LOW_SAMPLE_THRESHOLD } from '../../insight/low-sample.js';
import { DamagedEntryLog, type DamagedEntries, type DamagedEntriesPanel } from '../../caching/damaged-entries.js';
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
import { shareCountOf } from '../../metrics/definitions/share-panel-metric.js';
import { presentationOf } from '../../insight/presentation.js';
import { sampleDistributionOf } from '../../metrics/distribution.js';
import { reviewTimeMapOf } from '../../metrics/review-time-map.js';
import { reviewTimeBySizeOf } from '../../metrics/review-time-by-size.js';
import { sharePanelOf, type SharePanel } from '../../insight/share-panel.js';
import { calendarHeatmapOf as calendarHeatmapFor, type CalendarHeatmap } from '../../metrics/calendar-heatmap.js';
import { weeklyHeatmapOf } from '../../metrics/weekly-heatmap.js';
import type { LocalCacheReader } from '../../caching/local-cache.js';
import { localCacheCoverageOf, type LocalCacheCoverage, type LocalCachePanel } from './local-cache-coverage.js';
import type { MigrationPanel } from '../../repositories/migration.js';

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

export type DashboardRow = GroupRow;

export type DashboardMetric = GroupMetric;

export type PullRequestPanel = DamagedEntriesPanel | MigrationPanel | LocalCachePanel;

export interface Dashboard extends GroupResult {
  panels?: PullRequestPanel[];
  lowSampleThreshold: number;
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

function dashboardSummaryOf(definition: PullRequestMetricDefinition, sample: Sample, pools: Pools): PullRequestSummary {
  return pullRequestSummaryOf(definition, sample, definition.statistics, measurementOf(pools));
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
    ...(definition.reviewTimeBySize
      ? { reviewTimeBySize: reviewTimeBySizeOf(definition.reviewTimeBySize, pools.selected, measurementOf(pools)) }
      : {}),
    ...(definition.accompanyingPanel
      ? { sharePanel: accompanyingPanelOf(definition.accompanyingPanel, buckets, pools) }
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

function accompanyingPanelOf(
  definition: PanelMetricDefinition,
  buckets: PeriodBucket<PullRequestActivity>[],
  pools: Pools,
): SharePanel {
  const { judgement, wording } = definition.sharePanel;
  const measurement = measurementOf(pools);
  const countOf = (pullRequests: PullRequestActivity[], span: DateRange) => ({
    ...shareCountOf(definition.sharePanel, pullRequests, measurement),
    coverage: pools.history.coverageOf(span),
  });
  return sharePanelOf({
    wording: wording(measurement),
    judgement,
    periods: buckets.map(({ label, items, span, inProgress }) => ({
      period: label,
      inProgress,
      ...countOf(items, span),
    })),
    whole: countOf(pools.selected.pullRequests, pools.range),
    period: pools.period,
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

function pullRequestPanelsOf({ damaged, history }: Pools, coverage: LocalCacheCoverage): PullRequestPanel[] {
  return [
    ...(damaged.length > 0 ? [{ kind: 'damaged-entries' as const, damaged }] : []),
    ...(history.migration ? [{ kind: 'migration' as const, migration: history.migration }] : []),
    { kind: 'local-cache', coverage },
  ];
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
    metrics,
    panels: pullRequestPanelsOf(pools, localCache),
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
