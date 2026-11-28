import type { Statistic } from '../../metrics/statistics.js';
import type { ComparisonSkip } from './comparison.js';
import type { DashboardSummary } from './dashboard-summary.js';

const PERCENT = 100;
const MERGED_COUNT = 'n';

export type ChangeStatistic = Statistic | typeof MERGED_COUNT;

const TOTAL_STATISTICS: readonly ChangeStatistic[] = ['total', MERGED_COUNT];

export type ChangeSkip =
  | ComparisonSkip
  | {
      skipped: 'gapDaysInTotals' | 'previousRangeInGap' | 'selectedRangeInGap' | 'noPreviousPullRequests' | 'previousLowSample' | 'selectedLowSample' | 'previousZero';
    };

export interface PercentChange {
  percent: number;
  current: number;
  previous: number;
}

export type Change = PercentChange | ChangeSkip;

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

function valueOf(summary: DashboardSummary, statistic: ChangeStatistic): number | null | undefined {
  return statistic === MERGED_COUNT ? summary.n : summary.values[statistic];
}

function percentChangeOf(statistic: ChangeStatistic, ranges: Ranges): Change {
  const previous = valueOf(ranges.previous, statistic);
  if (!previous) return { skipped: 'previousZero' };
  const current = valueOf(ranges.current, statistic) as number;
  return { percent: Math.round(((current - previous) / previous) * PERCENT), current, previous };
}

function changeBetween(statistic: ChangeStatistic, ranges: Ranges): Change {
  const gapSkip = gapSkipOf(ranges);
  if (gapSkip) return gapSkip;
  if (ranges.previous.n === 0) return { skipped: 'noPreviousPullRequests' };
  const lowSampleSkip = statistic === MERGED_COUNT ? null : lowSampleSkipOf(ranges);
  return lowSampleSkip ?? percentChangeOf(statistic, ranges);
}

function changeOf(statistic: ChangeStatistic, { current, previous, gapDays }: Comparison): Change {
  if ('skipped' in previous) return previous;
  if (gapDays && TOTAL_STATISTICS.includes(statistic)) return { skipped: 'gapDaysInTotals' };
  return changeBetween(statistic, { current, previous });
}

export function changesOf(statistics: readonly Statistic[], comparison: Comparison): Partial<Record<ChangeStatistic, Change>> {
  return Object.fromEntries(([...statistics, MERGED_COUNT] satisfies ChangeStatistic[]).map((statistic) => [statistic, changeOf(statistic, comparison)]));
}
