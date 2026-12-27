import type { MetricOption } from './metric-option.js';
import type { Statistic } from './statistics/statistics.js';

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

export function summariesOf(metrics: readonly MetricInfo[]): MetricSummary[] {
  return metrics.map(({ family, id, description, statistics }) => ({ family, id, description, statistics }));
}
