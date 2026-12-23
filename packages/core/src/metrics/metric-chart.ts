import type { SummedCommitMetric } from './definitions/types.js';

export interface ChartDimension {
  label: string;
  options: string[];
}

export interface MetricChart {
  title: string;
  dimensions: ChartDimension[];
  ids: string[];
}

const STATISTIC: ChartDimension = { label: 'Statistic', options: ['Total', 'Daily rate'] };

export function chartOf({ id, dailyRate, chart, variants = [] }: SummedCommitMetric): MetricChart {
  const { title, variantSwitch } = chart;
  const switched = variantSwitch
    ? [
        {
          label: variantSwitch.label,
          options: [variantSwitch.ownLabel, ...variants.map(({ switchLabel }) => switchLabel)],
        },
      ]
    : [];
  const ids = [{ id, dailyRateId: dailyRate.id }, ...variants].flatMap((reading) => [reading.id, reading.dailyRateId]);
  return { title, dimensions: [...switched, STATISTIC], ids };
}
