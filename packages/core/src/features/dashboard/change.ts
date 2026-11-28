import type { ComparisonSkip } from './comparison.js';
import type { DashboardSummary } from './dashboard-summary.js';

const PERCENT = 100;
const MERGED_COUNT = 'n';
const TOTAL_STATISTICS: readonly string[] = ['total', MERGED_COUNT];

export type ChangeSkip =
  | ComparisonSkip
  | {
      skipped: 'gapDaysInTotals' | 'previousRangeInGap' | 'selectedRangeInGap' | 'noPreviousPullRequests' | 'previousLowSample' | 'selectedLowSample' | 'previousZero';
    };

export type Change = { percent: number } | ChangeSkip;

export interface Comparison {
  current: DashboardSummary;
  previous: DashboardSummary | ComparisonSkip;
  gapDays: boolean;
}

interface Ranges {
  current: DashboardSummary;
  previous: DashboardSummary;
}

function gapSkipOf({ current, previous }: Ranges): ChangeSkip | null {
  if (previous.noCountedDays) return { skipped: 'previousRangeInGap' };
  return current.noCountedDays ? { skipped: 'selectedRangeInGap' } : null;
}

function lowSampleSkipOf({ current, previous }: Ranges): ChangeSkip | null {
  if (previous.lowSample) return { skipped: 'previousLowSample' };
  return current.lowSample ? { skipped: 'selectedLowSample' } : null;
}

function valueOf(summary: DashboardSummary, statistic: string): number | null | undefined {
  return statistic === MERGED_COUNT ? summary.n : summary.values[statistic];
}

function percentChangeOf(statistic: string, { current, previous }: Ranges): Change {
  const before = valueOf(previous, statistic);
  if (!before) return { skipped: 'previousZero' };
  const now = valueOf(current, statistic) as number;
  return { percent: Math.round(((now - before) / before) * PERCENT) };
}

function changeBetween(statistic: string, ranges: Ranges): Change {
  const gapSkip = gapSkipOf(ranges);
  if (gapSkip) return gapSkip;
  if (ranges.previous.n === 0) return { skipped: 'noPreviousPullRequests' };
  const lowSampleSkip = statistic === MERGED_COUNT ? null : lowSampleSkipOf(ranges);
  return lowSampleSkip ?? percentChangeOf(statistic, ranges);
}

function changeOf(statistic: string, { current, previous, gapDays }: Comparison): Change {
  if ('skipped' in previous) return previous;
  if (gapDays && TOTAL_STATISTICS.includes(statistic)) return { skipped: 'gapDaysInTotals' };
  return changeBetween(statistic, { current, previous });
}

export function changesOf(statistics: readonly string[], comparison: Comparison): Record<string, Change> {
  return Object.fromEntries([...statistics, MERGED_COUNT].map((statistic) => [statistic, changeOf(statistic, comparison)]));
}
