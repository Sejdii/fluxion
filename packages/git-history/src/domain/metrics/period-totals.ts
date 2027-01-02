import { bucketsOf, countedDays, type Bucketing, type DateRange } from '@fluxion/insight';
import type { Buckets } from '#src/domain/metrics/size-metric.ts';
import type { PooledCommit } from '#src/domain/pooled-git-reads.ts';

export interface PeriodTotals {
  label: string;
  covers: DateRange;
  n: number;
  commits: PooledCommit[];
  inProgress: boolean;
  partial: boolean;
  days: number;
}

function periodsOf(bucketing: Bucketing, commits: PooledCommit[], now: Date, today: string): PeriodTotals[] {
  return bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) => ({
    label: bucket.label,
    covers: bucket.covers,
    n: bucket.items.length,
    commits: bucket.items,
    inProgress: bucket.inProgress,
    partial: !bucket.whole,
    days: countedDays(bucket.span, today, bucketing.calendar),
  }));
}

function wholeOf(period: string, covers: DateRange, commits: PooledCommit[], days: number): PeriodTotals {
  return { label: period, covers, n: commits.length, commits, inProgress: false, partial: false, days };
}

interface Resolved {
  bucketing: Bucketing;
  range: DateRange;
  today: string;
}

export function bucketsFor(
  { bucketing, range, today }: Resolved,
  commits: PooledCommit[],
  now: Date,
): Buckets<PeriodTotals> {
  const { period, calendar } = bucketing;
  return {
    periods: periodsOf(bucketing, commits, now, today),
    whole: wholeOf(period, range, commits, countedDays(range, today, calendar)),
    period,
  };
}
