import {
  sharePanelOf,
  type BrokenDownRepository,
  type Coverage,
  type DateRange,
  type PeriodBucket,
  type QueryPeriod,
  type SharePanel,
  type Sprint,
  type WorkingCalendar,
} from '@fluxion/insight';
import type { DamagedEntries } from '#src/domain/local-cache/damaged-entries.ts';
import type { AgentRule } from '#src/domain/metrics/agent-prs.ts';
import { calendarHeatmapOf as calendarHeatmapFor, type CalendarHeatmap } from '#src/domain/metrics/calendar-heatmap.ts';
import { shareCountOf } from '#src/domain/metrics/definitions/share-panel-metric.ts';
import type { PanelMetricDefinition, ShownPullRequestMetric } from '#src/domain/metrics/definitions/types.ts';
import { sampleDistributionOf } from '#src/domain/metrics/distribution.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { PullRequestMetricPanel } from '#src/domain/metrics/metric-panels.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';
import { reviewTimeBySizeOf } from '#src/domain/metrics/review-time-by-size.ts';
import { reviewTimeMapOf } from '#src/domain/metrics/review-time-map.ts';
import { weekdayBreakdownOf } from '#src/domain/metrics/weekday-breakdown.ts';
import { weeklyHeatmapOf } from '#src/domain/metrics/weekly-heatmap.ts';
import type { SelectedHistory } from '#src/domain/repositories/selected-history.ts';
import type { PullRequestActivity, RepositoryRef } from '#src/domain/source/pull-request-source.ts';

export interface Pools {
  period: QueryPeriod;
  range: DateRange;
  history: SelectedHistory;
  selected: Sample;
  locations: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  currentRepositories: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  brokenDown: readonly BrokenDownRepository[];
  calendar: WorkingCalendar;
  sprint: Sprint | undefined;
  damaged: DamagedEntries[];
  agents: AgentRule;
}

export function measurementOf({ calendar, agents }: Pools): Measurement {
  return { calendar, agents };
}

export function panelsOf(
  definition: ShownPullRequestMetric,
  buckets: PeriodBucket<PullRequestActivity>[],
  pools: Pools,
  now: Date,
): PullRequestMetricPanel[] {
  const { accompanyingPanel, reviewTimeMap } = definition;
  const measurement = measurementOf(pools);
  const panels = wholeRangePanelsOf(definition, pools);
  if (accompanyingPanel) {
    panels.push({ kind: 'share', share: accompanyingPanelOf(accompanyingPanel, buckets, pools) });
  }
  if (reviewTimeMap) {
    panels.push({
      kind: 'review-time-map',
      map: reviewTimeMapOf({ buckets, locations: pools.locations, measurement }),
    });
  }
  return [...panels, ...weekdayPanelsOf(definition, pools), ...heatmapPanelsOf(definition, pools, now)];
}

function wholeRangePanelsOf(
  { distribution, reviewTimeBySize }: ShownPullRequestMetric,
  pools: Pools,
): PullRequestMetricPanel[] {
  const measurement = measurementOf(pools);
  const panels: PullRequestMetricPanel[] = [];
  if (distribution) {
    const sampled = sampleDistributionOf(distribution, pools.selected, measurement);
    panels.push({ kind: 'distribution', distribution: sampled });
  }
  if (reviewTimeBySize) {
    const bySize = reviewTimeBySizeOf(reviewTimeBySize, pools.selected, measurement);
    panels.push({ kind: 'review-time-by-size', bySize });
  }
  return panels;
}

function weekdayPanelsOf({ weekdayBreakdown }: ShownPullRequestMetric, pools: Pools): PullRequestMetricPanel[] {
  if (!weekdayBreakdown) return [];
  const breakdown = weekdayBreakdownOf(weekdayBreakdown, pools.selected, measurementOf(pools));
  return [{ kind: 'weekday-breakdown', breakdown }];
}

function heatmapPanelsOf(definition: ShownPullRequestMetric, pools: Pools, now: Date): PullRequestMetricPanel[] {
  const panels: PullRequestMetricPanel[] = [];
  if (definition.weeklyHeatmap) {
    const heatmap = weeklyHeatmapOf(pools.selected.pullRequests, pools.calendar);
    panels.push({ kind: 'weekly-heatmap', heatmap });
  }
  if (definition.calendarHeatmap) {
    panels.push({ kind: 'calendar-heatmap', heatmap: calendarHeatmapOf(pools, now) });
  }
  return panels;
}

function calendarHeatmapOf(pools: Pools, now: Date): CalendarHeatmap {
  return calendarHeatmapFor({
    pullRequests: pools.selected.pullRequests,
    range: pools.range,
    now,
    calendar: pools.calendar,
  });
}

function accompanyingPanelOf(
  definition: PanelMetricDefinition,
  buckets: PeriodBucket<PullRequestActivity>[],
  pools: Pools,
): SharePanel {
  const { judgement, wording } = definition.sharePanel;
  const measurement = measurementOf(pools);
  const countOf = (pullRequests: PullRequestActivity[], coverage: Coverage) => ({
    ...shareCountOf(definition.sharePanel, pullRequests, measurement),
    coverage,
  });
  return sharePanelOf({
    wording: wording(measurement),
    judgement,
    periods: buckets.map((bucket) => ({
      period: bucket.label,
      inProgress: bucket.inProgress,
      ...countOf(bucket.items, pools.history.coverageOfPeriod(bucket)),
    })),
    whole: countOf(pools.selected.pullRequests, pools.selected.coverage),
    period: pools.period,
  });
}
