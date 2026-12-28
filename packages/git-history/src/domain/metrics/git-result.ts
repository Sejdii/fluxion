import type { MetricResult, MetricRow } from '@fluxion/insight';
import type { ShallowNote } from '#src/domain/metrics/shallow-note.ts';
import type { WeekdayRates } from '#src/domain/metrics/weekday-rates.ts';

export interface GitMetricRow extends MetricRow {
  added?: number;
  deleted?: number;
  changed?: number;
  change?: number | undefined;
}

export interface GitMetricResult extends MetricResult {
  shallowNotes?: ShallowNote[];
  weekdayRates?: WeekdayRates;
  rows: GitMetricRow[];
}
