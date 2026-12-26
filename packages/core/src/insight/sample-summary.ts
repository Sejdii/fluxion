import type { AgentTally } from './agent-tally.js';
import type { Coverage } from './coverage.js';
import { isLowSample } from './low-sample.js';
import type { Statistic } from './statistics.js';

export interface SummaryInput<Name extends Statistic> {
  n: number;
  statistics: readonly Name[];
  valueOf(statistic: Name): number | null;
  coverage: Coverage;
  flagsLowSample: boolean;
  agents?: AgentTally | undefined;
}

export interface SampleSummary<Name extends string = string> extends Coverage {
  n: number;
  values: Record<Name, number | null>;
  lowSample?: true;
  detail?: string;
  agents?: AgentTally;
}

export function summaryOf<Name extends Statistic>({
  n,
  statistics,
  valueOf,
  coverage,
  flagsLowSample,
  agents,
}: SummaryInput<Name>): SampleSummary<Name> {
  const values = Object.fromEntries(
    statistics.map((statistic) => [statistic, coverage.noCountedDays ? null : valueOf(statistic)]),
  ) as Record<Name, number | null>;
  const lowSample = flagsLowSample && isLowSample(n) && !coverage.noCountedDays;
  return {
    n,
    values,
    ...coverage,
    ...(lowSample ? { lowSample: true as const } : {}),
    ...(agents ? { agents } : {}),
  };
}
