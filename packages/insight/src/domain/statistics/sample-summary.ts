import type { Coverage } from './coverage.ts';
import { isLowSample } from './low-sample.ts';
import type { Statistic } from './statistics.ts';

export interface SummaryInput<Name extends Statistic> {
  n: number;
  statistics: readonly Name[];
  valueOf(statistic: Name): number | null;
  coverage: Coverage;
  flagsLowSample: boolean;
}

export interface SampleSummary<Name extends string = string> extends Coverage {
  n: number;
  values: Record<Name, number | null>;
  lowSample?: true;
}

export function summaryOf<Name extends Statistic>({
  n,
  statistics,
  valueOf,
  coverage,
  flagsLowSample,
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
  };
}
