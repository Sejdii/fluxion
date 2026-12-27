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
