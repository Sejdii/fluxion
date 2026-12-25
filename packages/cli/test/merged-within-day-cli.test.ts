import { expect, test } from 'vitest';
import type { MetricResult } from '@fluxion/core';
import { runWithMetricResult } from './cli-metric.js';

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

test('withAWorkScheduleItSaysTheTimeIsWorkingTime', async () => {
  const workSchedule = { days: ['mon' as const], start: '08:00', end: '16:00', timeZone: 'UTC' };

  const outcome = await runWithMetricResult({ ...result, workSchedule }, [...query, '--work-hours', '08:00-16:00']);

  expect(outcome.stdout).toContain('working time: mon 08:00-16:00 UTC');
});
