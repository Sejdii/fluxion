import type { Coverage } from '../repositories/migration-coverage.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { isLowSample } from './low-sample.js';
import type { Measurement } from './measurement.js';
import type { PullRequestMetricDefinition } from './definitions/types.js';
import type { AgentTally } from './agent-prs.js';
import type { Statistic } from './statistics.js';

export interface Sample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export interface SampleSummary<Name extends string = string> extends Coverage {
  n: number;
  values: Record<Name, number | null>;
  lowSample?: true;
  detail?: string;
  agents?: AgentTally;
}

export function summaryOf<Name extends Statistic>(
  definition: PullRequestMetricDefinition,
  { pullRequests, coverage }: Sample,
  statistics: readonly Name[],
  measurement: Measurement,
): SampleSummary<Name> {
  const agents = definition.tally?.(pullRequests, measurement);
  const n = agents ? agents.judged : pullRequests.length;
  const valueOf = (statistic: Name): number | null =>
    coverage.noCountedDays ? null : definition.calculate(pullRequests, statistic, measurement);
  const values = Object.fromEntries(statistics.map((statistic) => [statistic, valueOf(statistic)])) as Record<
    Name,
    number | null
  >;
  const lowSample = definition.perPullRequest && isLowSample(n) && !coverage.noCountedDays;
  return {
    n,
    values,
    ...coverage,
    ...(lowSample ? { lowSample: true as const } : {}),
    ...(agents ? { agents } : {}),
  };
}
