import type { Coverage } from '../insight/coverage.js';
import { summaryOf, type SampleSummary } from '../insight/sample-summary.js';
import type { Statistic } from '../insight/statistics.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import type { AgentTally } from './agent-tally.js';
import type { PullRequestMetricDefinition } from './definitions/types.js';
import type { Measurement } from './measurement.js';

export interface Sample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export interface PullRequestSummary<Name extends string = string> extends SampleSummary<Name> {
  agents?: AgentTally;
}

export function pullRequestSummaryOf<Name extends Statistic>(
  definition: PullRequestMetricDefinition,
  { pullRequests, coverage }: Sample,
  statistics: readonly Name[],
  measurement: Measurement,
): PullRequestSummary<Name> {
  const agents = definition.tally?.(pullRequests, measurement);
  const summary = summaryOf({
    n: agents ? agents.judged : pullRequests.length,
    statistics,
    valueOf: (statistic) => definition.calculate(pullRequests, statistic, measurement),
    coverage,
    flagsLowSample: definition.perPullRequest,
  });
  return { ...summary, ...(agents ? { agents } : {}) };
}
