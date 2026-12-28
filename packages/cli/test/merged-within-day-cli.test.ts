import { expect, test } from 'vitest';
import type { MetricResult } from '@fluxion/insight';
import { runWithMetricResult } from '#test/cli-metric.ts';

const result: MetricResult = {
  range: { since: '2026-01-01', until: '2026-02-28' },
  unit: 'share',
  rows: [
    { period: '2026-01', n: 6, value: 33.3 },
    { period: '2026-02', n: 2, value: 50, lowSample: true },
  ],
};
const query = ['pr', 'mergedWithinDay', 'share', 'monthly'];

test('printsTheShareMergedWithinADay', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome.stdout).toBe(
    [
      'period   mergedWithinDay (share)  n',
      '2026-01  33.3%                    6',
      '2026-02  50.0% (low n)            2',
      '',
    ].join('\n'),
  );
});
