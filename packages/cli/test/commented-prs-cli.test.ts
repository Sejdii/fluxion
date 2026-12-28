import { expect, test } from 'vitest';
import type { MetricResult } from '@fluxion/insight';
import { runWithMetricResult } from '#test/cli-metric.ts';

const result: MetricResult = {
  range: { since: '2026-01-01', until: '2026-04-20' },
  unit: 'share',
  rows: [
    { period: '2026-01', n: 7, value: 14.3 },
    { period: '2026-02', n: 2, value: 50, lowSample: true },
    { period: '2026-03', n: 0, value: null },
    { period: '2026-04', n: 0, value: null, inProgress: true },
  ],
};
const query = ['pr', 'commentedPrs', 'share', 'monthly'];

test('printsThePercentageWithOneDecimalAndFlagsLowSamples', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome.stdout).toBe(
    [
      'period                 commentedPrs (share)  n',
      '2026-01                14.3%                 7',
      '2026-02                50.0% (low n)         2',
      '2026-03                -                     0',
      '2026-04 (in progress)  -                     0',
      '',
    ].join('\n'),
  );
});

test('theJsonRowsCarryTheShare', async () => {
  const outcome = await runWithMetricResult(result, [...query, '--json']);

  expect(JSON.parse(outcome.stdout).rows).toEqual(result.rows);
});
