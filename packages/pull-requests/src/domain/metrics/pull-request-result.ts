import type { DamagedEntries } from '../local-cache/damaged-entries.ts';
import type { MigrationFacts } from '../repositories/migration.ts';
import type { AgentTally } from './agent-tally.ts';
import type { Distribution } from './distribution.ts';
import type { MetricResult, MetricRow } from '@fluxion/insight';
import type { ReviewTimeBySize } from './review-time-by-size.ts';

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
