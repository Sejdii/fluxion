import type { CommentedPrs } from '@fluxion/core';
import type { TrendSubject } from './trend.js';

const PERCENT = 100;

export interface CommentedBar {
  period: string;
  n: number;
  commented: number;
  uncommented: number;
  share: number | null;
  height: number;
  lowSample: boolean;
  inProgress: boolean;
  label: string;
}

export function shareText(share: number | null): string {
  return share === null ? '—' : `${share}%`;
}

function plural(count: number): string {
  return count === 1 ? 'PR' : 'PRs';
}

export function barLabelOf(period: string, commented: number, n: number, share: number | null): string {
  if (n === 0) return `${period}: no merged PRs`;
  return `${period}: ${commented} of ${n} ${plural(n)} commented (${shareText(share)})`;
}

export function barsOf(panel: CommentedPrs): CommentedBar[] {
  const tallest = Math.max(1, ...panel.rows.map((row) => row.n));
  return panel.rows.map((row) => {
    const share = row.values.share;
    return {
      period: row.period,
      n: row.n,
      commented: row.commented,
      uncommented: row.n - row.commented,
      share,
      height: (row.n / tallest) * PERCENT,
      lowSample: row.lowSample === true,
      inProgress: row.inProgress === true,
      label: barLabelOf(row.period, row.commented, row.n, share),
    };
  });
}

export function trendSubjectOf(panel: CommentedPrs): TrendSubject {
  return {
    unit: 'share',
    presentation: { preference: 'neutral', words: ['more', 'fewer'] },
    rows: panel.rows,
    trend: panel.trend,
  };
}
