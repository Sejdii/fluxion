import type { MetricOptions } from '../domain/index.js';

export type Query = MetricOptions & {
  metric: string;
  statistic: string;
  period: string;
};
