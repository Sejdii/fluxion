import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { QueryPeriod } from '#src/domain/calendar/range.ts';
import type { SampleSummary } from '#src/domain/statistics/sample-summary.ts';
import type { Statistic } from '#src/domain/statistics/statistics.ts';
import { trendOf, type Trend } from '#src/domain/statistics/trend.ts';

export interface SeriesBucket {
  label: string;
  covers?: DateRange;
  inProgress: boolean;
}

type DatesOf<Bucket> = Bucket extends { covers: DateRange } ? DateRange : unknown;

export type SeriesRow<Summary, Bucket> = Summary & DatesOf<Bucket> & { period: string; inProgress?: true };

export interface SeriesInput<Counted, Bucket, Summary> {
  buckets: Bucket[];
  whole: Counted;
  summarize(counted: Counted): Summary;
  statistic: Statistic;
  period: QueryPeriod;
}

export interface Series<Summary, Bucket> {
  rows: SeriesRow<Summary, Bucket>[];
  singleValue: Summary;
  trend: Trend;
}

export function seriesOf<Counted, Bucket extends Counted & SeriesBucket, Summary extends SampleSummary>({
  buckets,
  whole,
  summarize,
  statistic,
  period,
}: SeriesInput<Counted, Bucket, Summary>): Series<Summary, Bucket> {
  const rows = buckets.map((bucket) => {
    const row = { period: bucket.label, ...bucket.covers, ...summarize(bucket) };
    return (bucket.inProgress ? { ...row, inProgress: true } : row) as SeriesRow<Summary, Bucket>;
  });
  return { rows, singleValue: summarize(whole), trend: trendOf(rows, statistic, period) };
}
