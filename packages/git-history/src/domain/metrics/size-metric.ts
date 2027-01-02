import {
  breakdownFieldOf,
  presentationOf,
  seriesOf,
  type BrokenDownRepository,
  type DateRange,
  type QueryPeriod,
} from '@fluxion/insight';
import type { SizeMetricDefinition } from '#src/domain/metrics/definitions/types.ts';
import { brokenDownBy, repositorySizesOf } from '#src/domain/metrics/repository-parts.ts';
import { sizeOver, type PooledDelta } from '#src/domain/metrics/total-lines.ts';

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

function summaryOver(
  deltas: PooledDelta[],
  repositories: readonly BrokenDownRepository[] | undefined,
  { n, covers }: Bucket,
) {
  const { value, change } = sizeOver(deltas, covers);
  const parts = value === undefined ? undefined : repositorySizesOf(repositories, deltas, covers);
  return { n, values: { total: value, change }, ...(parts ? { parts } : {}) };
}

export function sizeMetricOf(
  definition: SizeMetricDefinition,
  { periods, whole, period }: Buckets,
  deltas: PooledDelta[],
  repositories: readonly BrokenDownRepository[],
) {
  const { id, unit, statistics, presentation, view } = definition;
  const brokenDown = brokenDownBy(definition, repositories);
  const { rows, singleValue, trend } = seriesOf({
    buckets: periods,
    whole,
    summarize: (bucket: Bucket) => summaryOver(deltas, brokenDown, bucket),
    statistic: 'total',
    period,
  });
  return {
    id,
    unit,
    statistics,
    presentation: presentationOf(presentation, false),
    view,
    ...breakdownFieldOf(brokenDown),
    rows: rows.map((row, index) => (periods[index]?.partial ? { ...row, partial: true as const } : row)),
    singleValue,
    trend,
  };
}
