import type { MetricOption } from './metric-option.js';
import type { Statistic } from '../insight/statistics.js';

export interface MetricInfo {
  id: string;
  family: string;
  description: string;
  statistics: readonly [Statistic, ...Statistic[]];
  unit?: string;
  options?: readonly MetricOption[];
}
