import { presentationOf, trendOf, type DateRange, type QueryPeriod } from '@fluxion/insight';
import type { SizeMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { sizeOver, type DatedDelta } from '#src/domain/metrics/total-lines.ts';

interface Bucket {
  period: string;
  covers: DateRange;
  n: number;
  inProgress: boolean;
  partial: boolean;
}

interface Buckets {
  periods: Bucket[];
  whole: Bucket;
  period: QueryPeriod;
}

function valuesOver(deltas: DatedDelta[], covers: DateRange) {
  const { value, change } = sizeOver(deltas, covers);
  return { total: value, change };
}

function rowOf({ period, covers, n, inProgress }: Bucket, deltas: DatedDelta[]) {
  const values = valuesOver(deltas, covers);
  return { period, ...covers, n, values, ...(inProgress ? { inProgress: true as const } : {}) };
}

export function sizeMetricOf(
  { id, unit, presentation, view }: SizeMetricDefinition,
  { periods, whole, period }: Buckets,
  deltas: DatedDelta[],
) {
  const sizes = periods.map((bucket) => rowOf(bucket, deltas));
  const values = valuesOver(deltas, whole.covers);
  return {
    id,
    unit,
    presentation: presentationOf(presentation, false),
    view,
    rows: sizes.map((row, index) => (periods[index]?.partial ? { ...row, partial: true as const } : row)),
    singleValue: { n: whole.n, values },
    trend: trendOf(sizes, 'total', period),
    ...(values.total === null ? {} : { standsWithoutItems: true as const }),
  };
}
