import type { DateRange } from './calendar/date-range.js';
import type { QueryPeriod } from './calendar/range.js';
import type { WorkSchedule } from './calendar/work-schedule.js';
import type { MetricPresentation } from './insight/presentation.js';
import type { SampleSummary } from './insight/sample-summary.js';
import type { Trend } from './insight/trend.js';
import type { MetricChart } from './metrics/metric-chart.js';
import type { MetricOptions } from './metrics/metric-option.js';
import type { Panel } from './metrics/panel.js';
import type { ViewKind } from './metrics/view-kind.js';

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
