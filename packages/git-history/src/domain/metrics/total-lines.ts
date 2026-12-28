import { dayBefore, type PeriodBucket } from '@fluxion/insight';
import type { LineDelta } from '#src/domain/git-history-source.ts';
import type { GitMetricRow } from '#src/domain/metrics/git-result.ts';

export interface DatedDelta extends LineDelta {
  date: string;
}

function sizeAtEndOf(deltas: readonly DatedDelta[], day: string): number | null {
  const landed = deltas.filter(({ date }) => date <= day);
  if (landed.length === 0) return null;
  return landed.reduce((size, { additions, deletions }) => size + additions - deletions, 0);
}

export function sizeRowOf(deltas: readonly DatedDelta[], bucket: PeriodBucket<DatedDelta>): GitMetricRow {
  const { since, until } = bucket.covers;
  const value = sizeAtEndOf(deltas, until);
  const change = value === null ? null : value - (sizeAtEndOf(deltas, dayBefore(since)) ?? 0);
  return {
    period: bucket.label,
    n: bucket.items.length,
    value,
    change,
    ...(bucket.inProgress ? { inProgress: true as const } : {}),
  };
}
