import type { DamagedEntries } from '../caching/damaged-entries.js';
import type { MigrationFacts } from '../repositories/migration.js';
import type { AgentTally } from './agent-tally.js';
import type { Distribution } from './distribution.js';
import type { MetricResult, MetricRow } from './metric-result.js';
import type { ReviewTimeBySize } from './review-time-by-size.js';

export interface PullRequestMetricRow extends MetricRow {
  agents?: AgentTally;
}

export interface PullRequestMetricResult extends MetricResult {
  migration?: MigrationFacts;
  damaged?: DamagedEntries[];
  rows: PullRequestMetricRow[];
  distribution?: Distribution;
  reviewTimeBySize?: ReviewTimeBySize;
}
