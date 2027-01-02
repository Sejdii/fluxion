import type { SampleSummary } from '@fluxion/insight';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import { dailyRate } from '#src/domain/metrics/daily-rate.ts';
import type { CommitMeasurement, CommitValue } from '#src/domain/metrics/definitions/types.ts';

export interface CommitSummary extends SampleSummary {
  detail?: string;
  parts?: number[];
}

export interface PeriodMeasure {
  valueOf: CommitValue;
  detailOf?: ((commits: readonly CommitActivity[], measurement: CommitMeasurement) => string | undefined) | undefined;
  days?: number | undefined;
}

export function summarizeCommits(
  commits: readonly CommitActivity[],
  { valueOf, detailOf, days }: PeriodMeasure,
  measurement: CommitMeasurement,
) {
  const total = valueOf(commits, measurement);
  const isRate = days !== undefined;
  const value = isRate && total !== undefined ? dailyRate(total, days) : total;
  const detail = detailOf?.(commits, measurement);
  return {
    n: commits.length,
    value,
    ...(isRate && value === undefined ? { noCountedDays: true as const } : {}),
    ...(detail ? { detail } : {}),
  };
}
