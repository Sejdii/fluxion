import { mannKendallScore, theilSenLine } from '#src/domain/statistics/trend-statistics.ts';
import { rounded, summarize, type Statistic } from '#src/domain/statistics/statistics.ts';
import type { SampleSummary } from '#src/domain/statistics/sample-summary.ts';
import { MIN_TREND_PERIODS, type QueryPeriod } from '#src/domain/calendar/range.ts';

const PERCENT = 100;
const STEADY_PERCENT = 10;
const SIGNIFICANT_SCORE = 1.96;
const ENDS_SHARE = 3;
const MIN_END_PERIODS = MIN_TREND_PERIODS / ENDS_SHARE;

const MONTHS_PER_QUARTER = 3;

interface TrendWindow {
  maxEndPeriods: number;
  smoothingPeriods: number;
}

const TREND_WINDOWS: Record<QueryPeriod, TrendWindow> = {
  daily: { maxEndPeriods: 10, smoothingPeriods: 7 },
  weekly: { maxEndPeriods: 8, smoothingPeriods: 7 },
  monthly: { maxEndPeriods: 3, smoothingPeriods: 3 },
  yearly: { maxEndPeriods: 2, smoothingPeriods: 3 },
  sprint: { maxEndPeriods: 4, smoothingPeriods: 3 },
  overall: { maxEndPeriods: 0, smoothingPeriods: 1 },
};

export interface TrendRow extends SampleSummary {
  period: string;
  inProgress?: true;
}

export interface TrendEnd {
  periods: string[];
  value: number;
}

export type TrendVerdict = 'rising' | 'falling' | 'steady' | 'noClearTrend';

export interface TrendPoint {
  period: string;
  value: number;
}

export interface TrendFit {
  from: TrendPoint;
  to: TrendPoint;
}

export interface TrendFigure {
  verdict: TrendVerdict;
  percent?: number;
  first: TrendEnd;
  last: TrendEnd;
  fit?: TrendFit;
}

export interface NotEnoughPeriods {
  verdict: 'notEnoughPeriods';
  usable: number;
  needed: number;
}

export interface TrendLayers {
  smoothed: TrendPoint[];
  steps: TrendEnd[];
}

export type Trend = (TrendFigure | NotEnoughPeriods) & TrendLayers;

interface UsablePeriod extends TrendPoint {
  index: number;
}

function valueOf(row: TrendRow, statistic: Statistic): number | undefined {
  if (row.inProgress || row.lowSample || (row.partial && statistic === 'total')) return undefined;
  return row.values[statistic];
}

function usablePeriodsOf(rows: TrendRow[], statistic: Statistic): UsablePeriod[] {
  return rows.flatMap((row, index) => {
    const value = valueOf(row, statistic);
    return value === undefined ? [] : [{ period: row.period, value, index }];
  });
}

function endOf(periods: UsablePeriod[]): TrendEnd {
  return {
    periods: periods.map(({ period }) => period),
    value: summarize(
      periods.map(({ value }) => value),
      'median',
    ) as number,
  };
}

function percentOf(first: TrendEnd, last: TrendEnd): number | undefined {
  return first.value === 0 ? undefined : Math.round(((last.value - first.value) / first.value) * PERCENT);
}

function isSteady(first: TrendEnd, last: TrendEnd): boolean {
  if (first.value === 0) return last.value === 0;
  return Math.abs((last.value - first.value) / first.value) * PERCENT < STEADY_PERCENT;
}

function verdictOf(first: TrendEnd, last: TrendEnd, values: number[]): TrendVerdict {
  if (isSteady(first, last)) return 'steady';
  const rising = last.value > first.value;
  const score = mannKendallScore(values);
  if (Math.abs(score) < SIGNIFICANT_SCORE || score > 0 !== rising) return 'noClearTrend';
  return rising ? 'rising' : 'falling';
}

function fitOf(usable: UsablePeriod[]): TrendFit {
  const line = theilSenLine(usable.map(({ index, value }) => ({ x: index, y: value })));
  const pointAt = ({ period, index }: UsablePeriod): TrendPoint => ({
    period,
    value: rounded(Math.max(0, line(index))),
  });
  return { from: pointAt(usable[0] as UsablePeriod), to: pointAt(usable[usable.length - 1] as UsablePeriod) };
}

function figureOf(usable: UsablePeriod[], size: number): TrendFigure {
  const first = endOf(usable.slice(0, size));
  const last = endOf(usable.slice(-size));
  const verdict = verdictOf(
    first,
    last,
    usable.map(({ value }) => value),
  );
  const percent = percentOf(first, last);
  const figure = { verdict, ...(percent === undefined ? {} : { percent }), first, last };
  return verdict === 'rising' || verdict === 'falling' ? { ...figure, fit: fitOf(usable) } : figure;
}

function smoothedOf(rows: TrendRow[], statistic: Statistic, period: QueryPeriod): TrendPoint[] {
  const reach = Math.floor(TREND_WINDOWS[period].smoothingPeriods / 2);
  const values = rows.map((row) => valueOf(row, statistic));
  return rows.flatMap((row, index) => {
    const near = values.slice(Math.max(0, index - reach), index + reach + 1).filter((value) => value !== undefined);
    const value = row.inProgress ? undefined : summarize(near, 'median');
    return value === undefined ? [] : [{ period: row.period, value }];
  });
}

function quarterOf(period: string): string | undefined {
  const month = /^(\d{4})-(\d{2})/.exec(period);
  return month ? `${month[1]}-Q${Math.ceil(Number(month[2]) / MONTHS_PER_QUARTER)}` : undefined;
}

function stepsOf(rows: TrendRow[], statistic: Statistic): TrendEnd[] {
  const quarters = new Map<string, TrendRow[]>();
  rows.forEach((row) => {
    const quarter = quarterOf(row.period);
    if (quarter) quarters.set(quarter, [...(quarters.get(quarter) ?? []), row]);
  });
  return [...quarters.values()].flatMap((quarter) => {
    const value = summarize(
      quarter.flatMap((row) => valueOf(row, statistic) ?? []),
      'median',
    );
    return value === undefined ? [] : [{ periods: quarter.map((row) => row.period), value }];
  });
}

function verdictPartOf(rows: TrendRow[], statistic: Statistic, period: QueryPeriod): TrendFigure | NotEnoughPeriods {
  const usable = usablePeriodsOf(rows, statistic);
  const size = Math.min(TREND_WINDOWS[period].maxEndPeriods, Math.floor(usable.length / ENDS_SHARE));
  if (size < MIN_END_PERIODS) return { verdict: 'notEnoughPeriods', usable: usable.length, needed: MIN_TREND_PERIODS };
  return figureOf(usable, size);
}

export function trendOf(rows: TrendRow[], statistic: Statistic, period: QueryPeriod): Trend {
  return {
    ...verdictPartOf(rows, statistic, period),
    smoothed: smoothedOf(rows, statistic, period),
    steps: stepsOf(rows, statistic),
  };
}
