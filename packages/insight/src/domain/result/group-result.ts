import type { DateRange } from '../calendar/date-range.ts';
import type { QueryPeriod } from '../calendar/range.ts';
import type { WorkSchedule } from '../calendar/work-schedule.ts';
import type { MetricOptions } from '../metric-option.ts';
import type { MetricPresentation } from '../statistics/presentation.ts';
import type { SampleSummary } from '../statistics/sample-summary.ts';
import type { Trend } from '../statistics/trend.ts';
import type { MetricChart } from './metric-chart.ts';
import type { Panel } from './panel.ts';
import type { ViewKind } from './view-kind.ts';

export interface GroupSummary extends SampleSummary {
  detail?: string;
}

export interface GroupRow extends GroupSummary, DateRange {
  period: string;
  inProgress?: true;
}

export interface GroupMetric {
  id: string;
  unit?: string;
  presentation: MetricPresentation;
  chart?: MetricChart;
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
  metrics: GroupMetric[];
  panels?: Panel[];
  emptyMessage?: string;
}
