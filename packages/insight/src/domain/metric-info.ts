import type { MetricOption } from '#src/domain/metric-option.ts';
import type { Statistic } from '#src/domain/statistics/statistics.ts';

export interface MetricInfo<Name extends string = string> {
  id: string;
  family: string;
  description: string;
  statistics: readonly [Statistic, ...Statistic[]];
  unit?: string;
  options?: readonly MetricOption<Name>[];
}

export interface MetricSummary {
  family: string;
  id: string;
  description: string;
  statistics: readonly string[];
}

export function summariesOf(metrics: readonly MetricSummary[]): MetricSummary[] {
  return metrics.map(({ family, id, description, statistics }) => ({ family, id, description, statistics }));
}
