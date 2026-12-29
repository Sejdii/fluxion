import type { WeekdayRates } from '#src/domain/metrics/weekday-rates.ts';

export type GitMetricPanel = {
  kind: 'weekday-rates';
  title: string;
  unit: string;
  countUnit: string;
  rates: WeekdayRates;
};
