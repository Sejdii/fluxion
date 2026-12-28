import type { DamagedEntries } from '#src/domain/local-cache/damaged-entries.ts';
import type { MigrationFacts } from '#src/domain/repositories/migration.ts';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import type { Distribution } from '#src/domain/metrics/distribution.ts';
import type { MetricResult, MetricRow } from '@fluxion/insight';
import type { ReviewTimeBySize } from '#src/domain/metrics/review-time-by-size.ts';
import type { WeekdayBreakdown } from '#src/domain/metrics/weekday-breakdown.ts';

export interface PullRequestMetricRow extends MetricRow {
  agents?: AgentTally;
}

export interface PullRequestMetricResult extends MetricResult {
  migration?: MigrationFacts;
  damaged?: DamagedEntries[];
  rows: PullRequestMetricRow[];
  distribution?: Distribution;
  reviewTimeBySize?: ReviewTimeBySize;
  weekdayBreakdown?: WeekdayBreakdown;
}
