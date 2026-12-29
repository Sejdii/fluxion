import type { WeekdayRates } from '#src/domain/metrics/weekday-rates.ts';

export type GitMetricPanel = { kind: 'weekday-rates'; unit: string; rates: WeekdayRates };
