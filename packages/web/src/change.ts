import type { Change, ChangeSkip, ChangeStatistic, DashboardMetric, DateRange, PercentChange } from '@fluxion/core';
import { formatValue } from './format.js';
import { preferenceOf, wordsOf, type Preference } from './metrics.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Tone = 'good' | 'bad' | 'neutral';

export interface ChangeContext {
  metric: DashboardMetric;
  previousRange: DateRange;
  lowSampleThreshold: number;
}

export interface ChangeLabel {
  tone: Tone;
  text: string;
  short: string;
}

export interface ChangeView {
  tone: Tone | 'none';
  text: string;
  short: string | null;
  sentence: string;
}

const STATISTIC_LABELS: Record<ChangeStatistic, string> = { median: 'Median', p90: 'p90', total: 'Total', n: 'Merged PRs' };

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

const AGAINST = 'than the previous range';

function wordOf(percent: number, statistic: ChangeStatistic, metric: DashboardMetric): string {
  if (percent === 0) return 'unchanged';
  const [rise, fall] = wordsOf(metric, statistic);
  return `${Math.abs(percent)}% ${percent > 0 ? rise : fall}`;
}

function changeLabelOf(percent: number, statistic: ChangeStatistic, metric: DashboardMetric): ChangeLabel {
  const preference = statistic === 'n' && metric.id !== 'prsMerged' ? 'neutral' : preferenceOf(metric);
  const text = wordOf(percent, statistic, metric);
  return { tone: toneOf(percent, preference), text, short: percent === 0 ? 'unchanged from the previous range' : `${text} ${AGAINST}` };
}

export function headlineLabelOf(statistic: ChangeStatistic, metric: DashboardMetric): ChangeLabel | null {
  const change = metric.tiles.changes[statistic];
  return change && 'percent' in change ? changeLabelOf(change.percent, statistic, metric) : null;
}

function comparedSentence({ percent, current, previous }: PercentChange, statistic: ChangeStatistic, { metric, previousRange }: ChangeContext): string {
  const format = (value: number): string => (statistic === 'n' ? value.toLocaleString('en-US') : formatValue(metric.unit, value));
  const dates = `${day(previousRange.since)} – ${day(previousRange.until)}`;
  return `${STATISTIC_LABELS[statistic]} ${format(current)} vs ${format(previous)} in the previous range (${dates}). Change: ${signed(percent)}.`;
}

export function changeViewOf(statistic: ChangeStatistic, context: ChangeContext): ChangeView {
  const change = context.metric.tiles.changes[statistic] as Change;
  if ('skipped' in change) return { tone: 'none', text: '—', short: null, sentence: `No comparison: ${reasonOf(change, context.lowSampleThreshold)}.` };
  const { tone, text, short } = changeLabelOf(change.percent, statistic, context.metric);
  return { tone, text, short, sentence: comparedSentence(change, statistic, context) };
}
