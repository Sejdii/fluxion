import { presentationOf, seriesOf, type DateRange, type QueryPeriod } from '@fluxion/insight';
import type { SizeMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { sizeOver, type DatedDelta } from '#src/domain/metrics/total-lines.ts';

interface Bucket {
  label: string;
  covers: DateRange;
  n: number;
  inProgress: boolean;
  partial: boolean;
}

export interface Buckets<Totals extends Bucket = Bucket> {
  periods: Totals[];
  whole: Totals;
  period: QueryPeriod;
}

function valuesOver(deltas: DatedDelta[], covers: DateRange) {
  const { value, change } = sizeOver(deltas, covers);
  return { total: value, change };
}

export function sizeMetricOf(
  { id, unit, statistics, presentation, view }: SizeMetricDefinition,
  { periods, whole, period }: Buckets,
  deltas: DatedDelta[],
) {
  const { rows, singleValue, trend } = seriesOf({
    buckets: periods,
    whole,
    summarize: ({ n, covers }: Bucket) => ({ n, values: valuesOver(deltas, covers) }),
    statistic: 'total',
    period,
  });
  return {
    id,
    unit,
    statistics,
    presentation: presentationOf(presentation, false),
    view,
    rows: rows.map((row, index) => (periods[index]?.partial ? { ...row, partial: true as const } : row)),
    singleValue,
    trend,
  };
}
