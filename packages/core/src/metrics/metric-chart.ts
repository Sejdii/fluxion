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

export function readingsOf({ id, value, presentation, dailyRate, variants = [] }: SummedCommitMetric) {
  const own = {
    id,
    dailyRateId: dailyRate.id,
    value,
    presentation,
    dailyRatePresentation: dailyRate.presentation,
  };
  const { position } = presentation;
  return [own, ...variants].map((reading) => ({
    ...reading,
    presentation: { ...reading.presentation, position },
    dailyRatePresentation: { ...reading.dailyRatePresentation, position },
  }));
}

const STATISTIC: ChartDimension = { label: 'Statistic', options: ['Total', 'Daily rate'] };

export function chartOf(definition: SummedCommitMetric): MetricChart {
  const { chart, variants = [] } = definition;
  const { title, variantSwitch } = chart;
  const switched = variantSwitch
    ? [
        {
          label: variantSwitch.label,
          options: [variantSwitch.ownLabel, ...variants.map(({ switchLabel }) => switchLabel)],
        },
      ]
    : [];
  const ids = readingsOf(definition).flatMap((reading) => [reading.id, reading.dailyRateId]);
  return { title, dimensions: [...switched, STATISTIC], ids };
}
