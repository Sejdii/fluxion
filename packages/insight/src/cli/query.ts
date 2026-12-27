import type { MetricOptions } from '../domain/index.ts';

export type Query = MetricOptions & {
  metric: string;
  statistic: string;
  period: string;
};
