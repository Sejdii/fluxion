import { dayBefore, type DateRange, type PeriodBucket } from '@fluxion/insight';
import type { LineDelta } from '#src/domain/git-history-source.ts';
import type { GitMetricRow } from '#src/domain/metrics/git-result.ts';

export interface DatedDelta extends LineDelta {
  date: string;
}

export type PooledDelta = DatedDelta & { repositoryPath: string };

function sizeAtEndOf(deltas: readonly DatedDelta[], day: string): number | undefined {
  const landed = deltas.filter(({ date }) => date <= day);
  if (landed.length === 0) return undefined;
  return landed.reduce((size, { additions, deletions }) => size + additions - deletions, 0);
}

export function sizeOver(deltas: readonly DatedDelta[], { since, until }: DateRange) {
  const value = sizeAtEndOf(deltas, until);
  const change = value === undefined ? undefined : value - (sizeAtEndOf(deltas, dayBefore(since)) ?? 0);
  return { value, change };
}

export function sizeRowOf(deltas: readonly DatedDelta[], bucket: PeriodBucket<DatedDelta>): GitMetricRow {
  return {
    period: bucket.label,
    n: bucket.items.length,
    ...sizeOver(deltas, bucket.covers),
    ...(bucket.inProgress ? { inProgress: true as const } : {}),
  };
}
