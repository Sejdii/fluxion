import type { GroupMetric, GroupResult, GroupRow } from '@fluxion/insight';
import { brokenDownRepositoriesOf, scheduleFactsOf, seriesOf, type BrokenDownRepository } from '@fluxion/insight';
import { selectedHistoryOf, type SelectedHistory } from '#src/domain/repositories/selected-history.ts';
import { type ProgressListener } from '@fluxion/insight';
import { trackMonths } from '#src/domain/features/dashboard/dashboard-progress.ts';
import {
  pullRequestSummaryOf,
  type PullRequestSummary,
  type Sample,
} from '#src/domain/metrics/pull-request-summary.ts';
import { LOW_SAMPLE_THRESHOLD } from '@fluxion/insight';
import { DamagedEntryLog, type DamagedEntriesPanel } from '#src/domain/local-cache/damaged-entries.ts';
import {
  bucketsOf,
  type PeriodBucket,
  type DateRange,
  DAY_PERIOD_MAX_MONTHS,
  type QueryPeriod,
  resolvePeriods,
  type WorkSchedule,
  type Sprint,
  type WorkingCalendar,
} from '@fluxion/insight';
import { displayName, repositoryKey, type PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { repositoryPartsOf } from '#src/domain/metrics/repository-parts.ts';
import { agentRuleOf } from '#src/domain/agent-rule.ts';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { declares } from '@fluxion/insight';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import type { PullRequestMetricPanel } from '#src/domain/metrics/metric-panels.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import type { MetricOptions } from '#src/domain/metrics/metric-option.ts';
import { definitionsOf } from '#src/domain/metrics/registry.ts';
import type { ShownPullRequestMetric } from '#src/domain/metrics/definitions/types.ts';
import { presentationOf } from '@fluxion/insight';
import type { LocalCacheReader } from '#src/domain/local-cache/local-cache.ts';
import {
  localCacheCoverageOf,
  type LocalCacheCoverage,
  type LocalCachePanel,
} from '#src/domain/local-cache/local-cache-coverage.ts';
import { measurementOf, panelsOf, type Pools } from '#src/domain/features/dashboard/dashboard-panels.ts';
import type { MigrationPanel } from '#src/domain/repositories/migration.ts';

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

function brokenDownOf(history: SelectedHistory): BrokenDownRepository[] {
  return brokenDownRepositoriesOf(
    history.repositories.map((repository) => ({
      path: repositoryKey(repository),
      name: displayName(repository),
      host: repository.host,
    })),
  );
}

function dashboardSummaryOf(definition: ShownPullRequestMetric, sample: Sample, pools: Pools) {
  const measurement = measurementOf(pools);
  const summary = pullRequestSummaryOf(definition, sample, definition.statistics, measurement);
  if (!definition.repositoryBreakdown || sample.coverage.noCountedDays) return summary;
  const parts = repositoryPartsOf(definition, sample.pullRequests, {
    repositories: pools.brokenDown,
    currentRepositories: pools.currentRepositories,
    measurement,
  });
  return { ...summary, parts };
}

function withoutTally({ agents, ...summary }: PullRequestSummary) {
  return { summary, tally: agents };
}

type CountedPeriod = PeriodBucket<PullRequestActivity> & ReturnType<typeof withoutTally>;

function agentTallyPanelsOf(periods: CountedPeriod[], range: AgentTally | undefined): PullRequestMetricPanel[] {
  if (!range) return [];
  const tallies = Object.fromEntries(periods.map(({ label, tally }) => [label, tally]));
  return [{ kind: 'agent-tally', periods: tallies as Record<string, AgentTally>, range }];
}

function metricOf(definition: ShownPullRequestMetric, pools: Pools, now: Date): DashboardMetric {
  const buckets = bucketsOf(pools, pools.selected.pullRequests, now, (pullRequest) => pullRequest.mergedAt);
  const periods: CountedPeriod[] = buckets.map((bucket) => {
    const sample = { pullRequests: bucket.items, coverage: pools.history.coverageOfPeriod(bucket) };
    return { ...bucket, ...withoutTally(dashboardSummaryOf(definition, sample, pools)) };
  });
  const whole = withoutTally(dashboardSummaryOf(definition, pools.selected, pools));
  const series = seriesOf({
    buckets: periods,
    whole,
    summarize: ({ summary }) => summary,
    statistic: definition.statistics[0],
    period: pools.period,
  });
  const panels = [...panelsOf(definition, buckets, pools, now), ...agentTallyPanelsOf(periods, whole.tally)];
  return {
    id: definition.id,
    ...(definition.unit ? { unit: definition.unit } : {}),
    ...(definition.view ? { view: definition.view } : {}),
    ...(definition.repositoryBreakdown
      ? { breakdown: { repositories: pools.brokenDown.map(({ label }) => label) } }
      : {}),
    statistics: definition.statistics,
    presentation: presentationOf(definition.presentation, pools.agents.onlyAuthor),
    ...series,
    ...(panels.length > 0 ? { panels } : {}),
    ...appliedOptionsOf(definition, pools.agents),
  };
}

function appliedOptionsOf(definition: ShownPullRequestMetric, { onlyAuthor, includeAgents }: AgentRule) {
  const options: MetricOptions = {
    ...(definition.tally ? { onlyAuthor } : {}),
    ...(declares(definition, 'includeAgents') ? { includeAgents } : {}),
  };
  return Object.keys(options).length > 0 ? { options } : {};
}

interface LoadPlan {
  request: DashboardRequest;
  period: QueryPeriod;
  range: DateRange;
  history: SelectedHistory;
  agents: AgentRule;
  calendar: WorkingCalendar;
}

async function loadPools(
  { request, period, range, history, agents, calendar }: LoadPlan,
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
    brokenDown: brokenDownOf(history),
    selected,
    locations: new Map(located.map(({ pullRequest, location }) => [pullRequest, location])),
    currentRepositories: new Map(located.map(({ pullRequest, current }) => [pullRequest, current])),
    calendar,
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
  const { range, bucketing, timeZone } = resolvePeriods(request, ports.publicHolidays, now, true);
  const { period } = bucketing;
  const history = await selectedHistoryOf(ports, timeZone);
  const agents = await agentRuleOf(ports.agentList, request.options);
  const pools = await loadPools({ request, period, range, history, agents, calendar: bucketing.calendar }, onProgress);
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
    ...scheduleFactsOf(bucketing.calendar),
    metrics,
    panels: pullRequestPanelsOf(pools, localCache),
  };
}
