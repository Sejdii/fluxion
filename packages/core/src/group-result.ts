import type { DamagedEntries } from './caching/damaged-entries.js';
import type { DateRange } from './calendar/date-range.js';
import type { QueryPeriod } from './calendar/range.js';
import type { WorkSchedule } from './calendar/work-schedule.js';
import type { CalendarHeatmap } from './metrics/calendar-heatmap.js';
import type { Distribution } from './metrics/distribution.js';
import type { MetricChart } from './metrics/metric-chart.js';
import type { MetricPresentation } from './insight/presentation.js';
import type { ReviewTimeMap } from './metrics/review-time-map.js';
import type { ReviewTimeBySize } from './metrics/review-time-by-size.js';
import type { CommitSummary } from './metrics/commit-summary.js';
import type { PullRequestSummary } from './metrics/pull-request-summary.js';
import type { SharePanel } from './insight/share-panel.js';
import type { Trend } from './insight/trend.js';
import type { ViewKind } from './metrics/view-kind.js';
import type { WeeklyHeatmap } from './metrics/weekly-heatmap.js';
import type { Panel } from './metrics/panel.js';
import type { MigrationFacts } from './repositories/migration.js';

export type GroupSummary = PullRequestSummary & CommitSummary;

export interface GroupRow extends PullRequestSummary, CommitSummary, DateRange {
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
  distribution?: Distribution;
  weeklyHeatmap?: WeeklyHeatmap;
  calendarHeatmap?: CalendarHeatmap;
  reviewTimeMap?: ReviewTimeMap;
  reviewTimeBySize?: ReviewTimeBySize;
  sharePanel?: SharePanel;
  onlyAuthor?: boolean;
  includeAgents?: boolean;
}

export interface RepositoryCoverage {
  repository: string;
  months: string[];
  cached: string[];
}

export interface LocalCacheCoverage {
  months: string[];
  inProgress: string | null;
  repositories: RepositoryCoverage[];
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
  migration?: MigrationFacts;
  damaged?: DamagedEntries[];
  localCache?: LocalCacheCoverage;
}
