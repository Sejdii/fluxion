import type { Coverage } from '#src/domain/statistics/coverage.ts';
import { isLowSample } from '#src/domain/statistics/low-sample.ts';
import type { Statistic } from '#src/domain/statistics/statistics.ts';

export interface SummaryInput<Name extends Statistic> {
  n: number;
  statistics: readonly Name[];
  valueOf(statistic: Name): number | undefined;
  coverage: Coverage;
  flagsLowSample: boolean;
}

export interface SampleSummary<Name extends string = string> extends Coverage {
  n: number;
  values: Partial<Record<Name, number>>;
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
    statistics.map((statistic) => [statistic, coverage.noCountedDays ? undefined : valueOf(statistic)]),
  ) as Partial<Record<Name, number>>;
  const lowSample = flagsLowSample && isLowSample(n) && !coverage.noCountedDays;
  return {
    n,
    values,
    ...coverage,
    ...(lowSample ? { lowSample: true as const } : {}),
  };
}
