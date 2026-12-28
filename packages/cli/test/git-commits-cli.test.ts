import { expect, test } from 'vitest';
import type { MetricResult } from '@fluxion/insight';
import { runWithMetricResult } from '#test/cli-metric.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const range = { since: '2026-03-01', until: '2026-03-31' };
const totals: MetricResult = { range, rows: [{ period: '2026-03', n: 2, value: 2 }] };
const MARCH = ['--since', '2026-03-01', '--until', '2026-03-31'];

test('theJsonRowsCarryNoLineFields', async () => {
  const outcome = await runWithMetricResult(totals, ['git', 'commits', 'total', 'monthly', ...MARCH, '--json']);

  expect(JSON.parse(outcome.stdout).rows).toEqual([{ period: '2026-03', n: 2, value: 2 }]);
});

test('perDayPrintsTheDailyRateWithTwoDecimalsAndTheCommitsPerDayUnit', async () => {
  const rate: MetricResult = { range, unit: 'commits/day', rows: [{ period: '2026-03', n: 2, value: 2 / 31 }] };

  const outcome = await runWithMetricResult(rate, ['git', 'commits', 'perDay', 'monthly', ...MARCH]);

  expect(outcome.stdout).toBe('period   commits (commits/day)  n\n2026-03  0.06                   2\n');
});

test('aRangeWithoutWorkingDaysSaysWhyThereIsNoRate', async () => {
  const noDays: MetricResult = { range, rows: [{ period: 'overall', n: 0, value: null, noCountedDays: true }] };

  const outcome = await runWithMetricResult(noDays, ['git', 'commits', 'perDay', 'overall']);

  expect(outcome.code).toBe(0);
  expect(outcome.stderr).toBe('note: no working days in this range, so there is no daily rate\n');
});

test('helpListsCommits', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', '--help']);

  expect(outcome.stdout).toMatch(/\n {2}commits\s+Commits .*statistics: total, perDay/);
});
