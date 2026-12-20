import type { Coverage } from '../repositories/migration-coverage.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { isLowSample } from './low-sample.js';
import type { MetricDefinition } from './registry.js';
import type { Statistic } from './statistics.js';
import type { WorkSchedule } from './work-schedule.js';

export interface Sample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

export interface SampleSummary<Name extends string = string> extends Coverage {
  n: number;
  values: Record<Name, number | null>;
  lowSample?: true;
  detail?: string;
}

export function summaryOf<Name extends Statistic>(
  definition: MetricDefinition,
  { pullRequests, coverage }: Sample,
  statistics: readonly Name[],
  schedule?: WorkSchedule,
): SampleSummary<Name> {
  const n = pullRequests.length;
  const valueOf = (statistic: Name): number | null =>
    coverage.noCountedDays ? null : definition.calculate(pullRequests, statistic, schedule);
  const values = Object.fromEntries(statistics.map((statistic) => [statistic, valueOf(statistic)])) as Record<
    Name,
    number | null
  >;
  const lowSample = definition.perPullRequest && isLowSample(n) && !coverage.noCountedDays;
  return { n, values, ...coverage, ...(lowSample ? { lowSample: true as const } : {}) };
}
