import type { Statistic } from './statistics.js';

export interface MetricInfo {
  id: string;
  family: string;
  description: string;
  statistics: readonly [Statistic, ...Statistic[]];
  unit?: string;
}
