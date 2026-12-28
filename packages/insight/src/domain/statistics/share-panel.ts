import type { QueryPeriod } from '#src/domain/calendar/range.ts';
import type { Coverage } from '#src/domain/statistics/coverage.ts';
import { percentShare } from '#src/domain/statistics/percent-share.ts';
import type { Judgement } from '#src/domain/statistics/presentation.ts';
import { summaryOf, type SampleSummary } from '#src/domain/statistics/sample-summary.ts';
import { trendOf, type Trend } from '#src/domain/statistics/trend.ts';

export interface SharePanelWording {
  title: string;
  description: string;
  partLabel: string;
  restLabel: string;
}

export interface SharePanelSummary extends SampleSummary<'share'> {
  part: number;
}

export interface SharePanelRow extends SharePanelSummary {
  period: string;
  inProgress?: true;
}

export interface SharePanel extends SharePanelWording {
  presentation: Judgement;
  rows: SharePanelRow[];
  singleValue: SharePanelSummary;
  trend: Trend;
}

export interface ShareCount {
  n: number;
  part: number;
  coverage: Coverage;
}

export interface SharePeriod extends ShareCount {
  period: string;
  inProgress: boolean;
}

export interface SharePanelInput {
  wording: SharePanelWording;
  judgement: Judgement;
  periods: SharePeriod[];
  whole: ShareCount;
  period: QueryPeriod;
}

export function shareOf({ n, part }: Pick<ShareCount, 'n' | 'part'>): number | undefined {
  return percentShare(part, n);
}

function summarized(count: ShareCount): SharePanelSummary {
  const { n, part, coverage } = count;
  const summary = summaryOf({
    n,
    statistics: ['share' as const],
    valueOf: () => shareOf(count),
    coverage,
    flagsLowSample: true,
  });
  return { ...summary, part };
}

export function sharePanelOf({ wording, judgement, periods, whole, period }: SharePanelInput): SharePanel {
  const rows = periods.map((counted): SharePanelRow => {
    const row = { period: counted.period, ...summarized(counted) };
    return counted.inProgress ? { ...row, inProgress: true } : row;
  });
  return {
    ...wording,
    presentation: judgement,
    rows,
    singleValue: summarized(whole),
    trend: trendOf(rows, 'share', period),
  };
}
