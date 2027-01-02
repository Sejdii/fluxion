import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { QueryPeriod } from '#src/domain/calendar/range.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import type { MetricOptions } from '#src/domain/metric-option.ts';
import type { MetricPresentation } from '#src/domain/statistics/presentation.ts';
import type { SampleSummary } from '#src/domain/statistics/sample-summary.ts';
import type { Statistic } from '#src/domain/statistics/statistics.ts';
import type { Trend } from '#src/domain/statistics/trend.ts';
import type { MetricChart } from '#src/domain/result/metric-chart.ts';
import type { Panel } from '#src/domain/result/panel.ts';
import type { RepositoryBreakdown } from '#src/domain/result/repository-breakdown.ts';
import type { ViewKind } from '#src/domain/result/view-kind.ts';

export interface GroupSummary extends SampleSummary {
  detail?: string;
  parts?: number[];
}

export interface GroupRow extends GroupSummary, DateRange {
  period: string;
  inProgress?: true;
}

export interface GroupMetric {
  id: string;
  unit?: string;
  statistics: readonly Statistic[];
  presentation: MetricPresentation;
  chart?: MetricChart;
  breakdown?: RepositoryBreakdown;
  view?: ViewKind;
  rows: GroupRow[];
  singleValue: GroupSummary;
  trend: Trend;
  panels?: Panel[];
  options?: MetricOptions;
}

export interface GroupResult {
  period: QueryPeriod;
  range: DateRange;
  n: number;
  fetchedAt: string;
  dayPeriodMaxMonths: number;
  repositories: string[];
  workSchedule?: WorkSchedule;
  dayHours: number;
  metrics: GroupMetric[];
  panels?: Panel[];
  emptyMessage?: string;
}
