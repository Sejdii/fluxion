import type { SharePanel } from '@fluxion/insight';
import type { TrendSubject } from '@fluxion/insight/web';

const PERCENT = 100;

export interface ShareBar {
  period: string;
  n: number;
  part: number;
  rest: number;
  share?: number | undefined;
  height: number;
  lowSample: boolean;
  inProgress: boolean;
  label: string;
}

export function shareText(share: number | undefined): string {
  return share === undefined ? '—' : `${share}%`;
}

function plural(count: number): string {
  return count === 1 ? 'PR' : 'PRs';
}

function barLabelOf({ period, part, n, values }: SharePanel['rows'][number], partLabel: string): string {
  if (n === 0) return `${period}: no merged PRs`;
  return `${period}: ${part} of ${n} ${plural(n)} ${partLabel} (${shareText(values.share)})`;
}

export function barsOf(panel: SharePanel): ShareBar[] {
  const tallest = Math.max(1, ...panel.rows.map((row) => row.n));
  return panel.rows.map((row) => ({
    period: row.period,
    n: row.n,
    part: row.part,
    rest: row.n - row.part,
    share: row.values.share,
    height: (row.n / tallest) * PERCENT,
    lowSample: row.lowSample === true,
    inProgress: row.inProgress === true,
    label: barLabelOf(row, panel.partLabel),
  }));
}

export function trendSubjectOf(panel: SharePanel): TrendSubject {
  return {
    unit: 'share',
    presentation: panel.presentation,
    rows: panel.rows,
    trend: panel.trend,
  };
}
