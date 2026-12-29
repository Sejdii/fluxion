import type { QueryPeriod, TrendEnd, TrendFigure, TrendPoint } from '@fluxion/insight';
import type { ChartTrend } from '@fluxion/chart';
import type { Tone, TrendSubject } from '@fluxion/insight/web';
import { formatValue } from '#src/format.ts';
import { preferenceOf, wordsOf } from '#src/metrics.ts';
import type { WorkingDay } from '#src/working-day.ts';

export type { Tone, TrendSubject };

interface TrendEnds {
  first: string;
  firstValue: string;
  last: string;
  lastValue: string;
}

export interface TrendView {
  tone: Tone | 'none';
  text: string;
  ends: TrendEnds | null;
  note: string | null;
}

export const PERIOD_UNITS: Record<QueryPeriod, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
  sprint: 'sprint',
  overall: 'period',
};

const NOTES: Record<string, string> = {
  steady: 'The ends differ by less than 10%.',
  noClearTrend: 'The periods in between move too unevenly to call it a trend.',
};

const LEFT_OUT = 'Periods in progress, low samples and partial totals are left out.';

function toneOf(figure: TrendFigure, metric: TrendSubject): Tone {
  const preference = preferenceOf(metric);
  if (figure.verdict === 'steady' || figure.verdict === 'noClearTrend' || preference === 'neutral') return 'neutral';
  return (figure.verdict === 'rising') === (preference === 'higher') ? 'good' : 'bad';
}

function movingText(figure: TrendFigure, metric: TrendSubject): string {
  const [rise, fall] = wordsOf(metric);
  const rising = figure.verdict === 'rising';
  const word = rising ? rise : fall;
  return `${rising ? '↗' : '↘'} ${figure.percent === undefined ? `${word}, up from 0` : `${Math.abs(figure.percent)}% ${word}`}`;
}

function textOf(figure: TrendFigure, metric: TrendSubject): string {
  if (figure.verdict === 'steady') return '→ steady';
  if (figure.verdict === 'noClearTrend') return '~ no clear trend';
  return movingText(figure, metric);
}

function indexOf(metric: TrendSubject, period: string | undefined): number {
  return metric.rows.findIndex((row) => row.period === period);
}

function endLabel(end: TrendEnd, metric: TrendSubject, unit: string): string {
  const positions = end.periods.map((period) => indexOf(metric, period));
  const spread = (positions[positions.length - 1] ?? 0) - (positions[0] ?? 0) + 1;
  return `${end.periods.length} ${spread > end.periods.length ? 'counted ' : ''}${unit}s`;
}

function endLabelsOf(
  figure: TrendFigure,
  metric: TrendSubject,
  period: QueryPeriod,
): Pick<TrendEnds, 'first' | 'last'> {
  const unit = PERIOD_UNITS[period];
  return {
    first: `first ${endLabel(figure.first, metric, unit)}`,
    last: `last ${endLabel(figure.last, metric, unit)}`,
  };
}

function endsOf(figure: TrendFigure, metric: TrendSubject, period: QueryPeriod, day: WorkingDay): TrendEnds {
  const format = (value: number): string => formatValue(metric.unit, value, day);
  return {
    ...endLabelsOf(figure, metric, period),
    firstValue: format(figure.first.value),
    lastValue: format(figure.last.value),
  };
}

function spanOf(metric: TrendSubject, end: TrendEnd): { from: number; to: number; value: number } {
  return {
    from: indexOf(metric, end.periods[0]),
    to: indexOf(metric, end.periods[end.periods.length - 1]),
    value: end.value,
  };
}

function chartEndsOf(metric: TrendSubject, period: QueryPeriod): Pick<ChartTrend, 'first' | 'last' | 'fit'> {
  const { trend } = metric;
  if (trend.verdict === 'notEnoughPeriods') return {};
  const ends = endLabelsOf(trend, metric, period);
  const point = ({ period: at, value }: TrendPoint) => ({ index: indexOf(metric, at), value });
  const fit = trend.fit ? { fit: { from: point(trend.fit.from), to: point(trend.fit.to) } } : {};
  return {
    first: { ...spanOf(metric, trend.first), label: ends.first },
    last: { ...spanOf(metric, trend.last), label: ends.last },
    ...fit,
  };
}

function smoothedByRow(metric: TrendSubject): ChartTrend['smoothed'] {
  const values = new Map(metric.trend.smoothed.map(({ period, value }) => [period, value]));
  return metric.rows.map((row) => values.get(row.period) ?? null);
}

export function chartTrendOf(metric: TrendSubject, period: QueryPeriod): ChartTrend {
  const steps = metric.trend.steps.map((step) => spanOf(metric, step));
  return { smoothed: smoothedByRow(metric), steps, ...chartEndsOf(metric, period) };
}

export function trendLabelOf(metric: TrendSubject): Pick<TrendView, 'tone' | 'text'> {
  const { trend } = metric;
  if (trend.verdict === 'notEnoughPeriods') return { tone: 'none', text: '· not enough periods' };
  return { tone: toneOf(trend, metric), text: textOf(trend, metric) };
}

export function trendViewOf(metric: TrendSubject, period: QueryPeriod, day: WorkingDay): TrendView {
  const { trend } = metric;
  const label = trendLabelOf(metric);
  if (trend.verdict === 'notEnoughPeriods')
    return {
      ...label,
      ends: null,
      note: `A trend needs at least ${trend.needed} usable periods; this range has ${trend.usable}. ${LEFT_OUT}`,
    };
  return { ...label, ends: endsOf(trend, metric, period, day), note: NOTES[trend.verdict] ?? null };
}
