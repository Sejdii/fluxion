import type { QueryPeriod } from '../calendar/range.js';
import type { Coverage } from './coverage.js';
import { percentShare } from './percent-share.js';
import type { Judgement } from './presentation.js';
import { summaryOf, type SampleSummary } from './sample-summary.js';
import { trendOf, type Trend } from './trend.js';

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

function summarized({ n, part, coverage }: ShareCount): SharePanelSummary {
  const summary = summaryOf({
    n,
    statistics: ['share' as const],
    valueOf: () => percentShare(part, n),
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
