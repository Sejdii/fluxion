import type { PullRequestMetricResult, ReviewTimeBySize, SizeBin } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { runWithMetricResult } from '#test/cli-metric.ts';

const EMPTY = { n: 0, waiting: { median: null, p90: null }, total: { median: null, p90: null } };

const bins: SizeBin[] = [
  { lower: 0, upper: 50, n: 101, waiting: { median: 1.6, p90: 5.1 }, total: { median: 3.7, p90: 11.9 } },
  { lower: 50, upper: 200, n: 104, waiting: { median: 3.4, p90: 13.4 }, total: { median: 8.5, p90: 18.5 } },
  {
    lower: 200,
    upper: 500,
    n: 2,
    waiting: { median: 4.9, p90: null },
    total: { median: 15.5, p90: null },
    lowSample: true,
  },
  { lower: 500, upper: 1000, ...EMPTY, lowSample: true },
  { lower: 1000, upper: null, n: 22, waiting: { median: 12.5, p90: 115 }, total: { median: 50, p90: 420 } },
];

const reviewTimeBySize: ReviewTimeBySize = { n: 229, bins };
const range = { since: '2026-01-01', until: '2026-04-30' };
const result: PullRequestMetricResult = { range, unit: 'hours', rows: [], reviewTimeBySize };
const query = ['pr', 'prSize', 'reviewTime', 'overall'];

const table = [
  'lines    n    waiting median  waiting p90  total median   total p90',
  '<50      101  1.6h            5.1h         3.7h           11.9h',
  '50-199   104  3.4h            13.4h        8.5h           18.5h',
  '200-499  2    4.9h (low n)    -            15.5h (low n)  -',
  '500-999  0    -               -            -              -',
  '1000+    22   12.5h           115h         50h            420h',
  '',
].join('\n');

test('printsOneRowPerBinWithBothDurationsAndFlagsLowSamples', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome).toMatchObject({ code: 0, stderr: '', stdout: table });
});

test('theWorkingTimeAndPartialNotesAppearAboveTheTable', async () => {
  const workSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
  const partial = { ...result, workSchedule, reviewTimeBySize: { ...reviewTimeBySize, partial: true as const } };

  const outcome = await runWithMetricResult(partial, query);

  expect(outcome.stdout).toContain('working time: mon 09:00-17:00 UTC\npartial (migration)\nlines');
});

test('jsonCarriesTheBinsInPlaceOfRows', async () => {
  const damaged = [{ repository: 'github.com/acme/web', months: ['2026-03'] }];

  const outcome = await runWithMetricResult({ ...result, damaged }, [...query, '--include-agents', '--json']);

  expect(JSON.parse(outcome.stdout)).toEqual({
    metric: 'prSize',
    statistic: 'reviewTime',
    period: 'overall',
    includeAgents: true,
    range,
    unit: 'hours',
    damaged,
    n: 229,
    bins,
  });
});

test('prHelpListsReviewTimeForPrSize', async () => {
  const outcome = await runWithMetricResult(result, ['pr', '--help']);

  expect(outcome.stdout).toContain('Lines added plus lines deleted (statistics: median, p90, reviewTime)');
});
