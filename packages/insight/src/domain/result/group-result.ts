import type { DateRange } from '../calendar/date-range.js';
import type { QueryPeriod } from '../calendar/range.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';
import type { MetricOptions } from '../metric-option.js';
import type { MetricPresentation } from '../statistics/presentation.js';
import type { SampleSummary } from '../statistics/sample-summary.js';
import type { Trend } from '../statistics/trend.js';
import type { MetricChart } from './metric-chart.js';
import type { Panel } from './panel.js';
import type { ViewKind } from './view-kind.js';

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
