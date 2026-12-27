import type { MetricOptions } from '#src/domain/index.ts';

export type Query = MetricOptions & {
  metric: string;
  statistic: string;
  period: string;
};
