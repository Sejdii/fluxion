import type { Change, ChangeSkip, DashboardMetric, DashboardSummary, DateRange } from '@fluxion/core';
import { formatValue } from './format.js';
import { preferenceOf, type Preference } from './metrics.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Statistic = 'median' | 'p90' | 'total' | 'n';
export type Tone = 'good' | 'bad' | 'neutral';

export interface ChangeContext {
  metric: DashboardMetric;
  previousRange: DateRange;
  lowSampleThreshold: number;
}

export interface Movement {
  tone: Tone;
  text: string;
  short: string;
}

export interface ChangeView {
  tone: Tone | 'none';
  text: string;
  sentence: string;
}

const STATISTIC_LABELS: Record<Statistic, string> = { median: 'Median', p90: 'p90', total: 'Total', n: 'Merged PRs' };

type PlainSkip = Exclude<ChangeSkip['skipped'], 'largeLoad' | 'previousLowSample' | 'selectedLowSample'>;

const REASONS: Record<PlainSkip, string> = {
  turnedOff: 'the comparison is turned off in Settings',
  countUnavailable: 'the merged PR count could not be checked; press Refresh to try again, or set Compare with previous range to Always',
  gapDaysInTotals: 'the ranges include migration gap days, so their totals cover different numbers of days',
  previousRangeInGap: 'the previous range falls entirely in a migration gap',
  selectedRangeInGap: 'the selected range falls entirely in a migration gap',
  noPreviousPullRequests: 'the previous range had no merged PRs',
  previousZero: 'the previous value is zero',
};

function reasonOf(skip: ChangeSkip, lowSampleThreshold: number): string {
  switch (skip.skipped) {
    case 'largeLoad':
      return `the selected range has more than ${skip.threshold.toLocaleString('en-US')} merged PRs; set Compare with previous range to Always to compare anyway`;
    case 'previousLowSample':
      return `the previous range had fewer than ${lowSampleThreshold} merged PRs`;
    case 'selectedLowSample':
      return `the selected range has fewer than ${lowSampleThreshold} merged PRs`;
    default:
      return REASONS[skip.skipped];
  }
}

function day(iso: string): string {
  const [, month, date] = iso.split('-');
  return `${Number(date)} ${MONTHS[Number(month) - 1] ?? ''}`;
}

function signed(percent: number): string {
  if (percent > 0) return `+${percent}%`;
  return percent < 0 ? `−${Math.abs(percent)}%` : '0%';
}

function toneOf(percent: number, preference: Preference): Tone {
  if (percent === 0 || preference === 'neutral') return 'neutral';
  return (percent > 0) === (preference === 'higher') ? 'good' : 'bad';
}

function movementOf(percent: number, statistic: Statistic, metric: DashboardMetric): Movement {
  const arrow = percent === 0 ? '●' : percent > 0 ? '▲' : '▼';
  const preference = statistic === 'n' && metric.id !== 'prsMerged' ? 'neutral' : preferenceOf(metric);
  const direction = percent === 0 ? 'unchanged' : `${percent > 0 ? 'up' : 'down'} ${Math.abs(percent)}%`;
  return { tone: toneOf(percent, preference), text: `${arrow} ${Math.abs(percent)}%`, short: `${direction} vs previous range` };
}

export function headlineMovementOf(statistic: Statistic, metric: DashboardMetric): Movement | null {
  const change = metric.tiles.changes[statistic];
  return change && 'percent' in change ? movementOf(change.percent, statistic, metric) : null;
}

function comparedSentence(percent: number, statistic: Statistic, { metric, previousRange }: ChangeContext): string {
  const valueIn = (summary: DashboardSummary): string =>
    statistic === 'n' ? summary.n.toLocaleString('en-US') : formatValue(metric.unit, summary.values[statistic]);
  const { current, previous } = metric.tiles;
  const dates = `${day(previousRange.since)} – ${day(previousRange.until)}`;
  return `${STATISTIC_LABELS[statistic]} ${valueIn(current)} vs ${valueIn(previous as DashboardSummary)} in the previous range (${dates}). Change: ${signed(percent)}.`;
}

export function changeViewOf(statistic: Statistic, context: ChangeContext): ChangeView {
  const change = context.metric.tiles.changes[statistic] as Change;
  if ('skipped' in change) return { tone: 'none', text: '—', sentence: `No comparison: ${reasonOf(change, context.lowSampleThreshold)}.` };
  const { tone, text } = movementOf(change.percent, statistic, context.metric);
  return { tone, text, sentence: comparedSentence(change.percent, statistic, context) };
}
