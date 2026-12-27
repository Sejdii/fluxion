import type { Coverage } from '@fluxion/insight';
import { summaryOf, type SampleSummary } from '@fluxion/insight';
import type { Statistic } from '@fluxion/insight';
import type { PullRequestActivity } from '../source/pull-request-source.ts';
import type { AgentTally } from './agent-tally.ts';
import type { PullRequestMetricDefinition } from './definitions/types.ts';
import type { Measurement } from './measurement.ts';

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
