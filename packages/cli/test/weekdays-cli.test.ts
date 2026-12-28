import type { PullRequestMetricResult, WeekdayBreakdown } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { runWithMetricResult } from '#test/cli-metric.ts';

const days: WeekdayBreakdown['days'] = [
  { weekday: 'mon', n: 12, median: 1.6, p90: 5.1 },
  { weekday: 'tue', n: 2, median: 4.9, lowSample: true },
  { weekday: 'wed', n: 0, lowSample: true },
];

const weekdayBreakdown: WeekdayBreakdown = { n: 14, days };
const range = { since: '2026-01-01', until: '2026-04-30' };
const result: PullRequestMetricResult = { range, unit: 'hours', rows: [], weekdayBreakdown };
const query = ['pr', 'reviewWaitingTime', 'weekdays', 'overall'];

const table = [
  'weekday  n   median        p90',
  'Mon      12  1.6h          5.1h',
  'Tue      2   4.9h (low n)  -',
  'Wed      0   - (low n)     -',
  '',
].join('\n');

test('printsOneRowPerWeekdayAndFlagsLowSamples', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome).toMatchObject({ code: 0, stderr: '', stdout: table });
});

test('theNonWorkingCountAppearsAboveTheTable', async () => {
  const outcome = await runWithMetricResult(
    { ...result, weekdayBreakdown: { ...weekdayBreakdown, nonWorking: 3 } },
    query,
  );

  expect(outcome.stdout).toContain('left out, ready on a non-working day: 3\nweekday');
});

test('aPartialRangeIsNotedAboveTheTable', async () => {
  const partial = { ...weekdayBreakdown, partial: true as const };

  const outcome = await runWithMetricResult({ ...result, weekdayBreakdown: partial }, query);

  expect(outcome.stdout).toContain('partial (migration)\nweekday');
});

test('jsonCarriesTheWeekdaysInPlaceOfRows', async () => {
  const outcome = await runWithMetricResult(result, [...query, '--include-agents', '--json']);

  expect(JSON.parse(outcome.stdout)).toEqual({
    metric: 'reviewWaitingTime',
    statistic: 'weekdays',
    period: 'overall',
    includeAgents: true,
    range,
    unit: 'hours',
    n: 14,
    days,
  });
});

test('commentCountsArePrintedWithoutAUnit', async () => {
  const comments: PullRequestMetricResult = { range, rows: [], weekdayBreakdown };

  const outcome = await runWithMetricResult(comments, ['pr', 'comments', 'weekdays', 'overall']);

  expect(outcome.stdout).toContain('Mon      12  1.6          5.1\nTue      2   4.9 (low n)  -\n');
});

test.each([
  'reviewWaitingTime median, p90, distribution',
  'totalReviewTime median, p90',
  'comments median, p90, total',
])('prHelpListsWeekdaysFor %s', async (listed) => {
  const [metric, statistics] = [listed.slice(0, listed.indexOf(' ')), listed.slice(listed.indexOf(' ') + 1)];

  const outcome = await runWithMetricResult(result, ['pr', '--help']);

  expect(outcome.stdout).toMatch(new RegExp(`${metric} .*\\(statistics: ${statistics}, weekdays\\)`));
});
