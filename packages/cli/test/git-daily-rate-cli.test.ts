import { expect, test } from 'vitest';
import type { GitMetricResult } from '@fluxion/git-history';
import { runWithMetricResult } from '#test/cli-metric.ts';

const range = { since: '2026-03-07', until: '2026-03-15' };
const perDay = (rows: GitMetricResult['rows']): GitMetricResult => ({ range, unit: 'lines/day', rows });
const noDays = { n: 0, value: null, noCountedDays: true as const, added: 0, deleted: 0, changed: 0 };

test('perDayPrintsTheDailyRateWithOneDecimalAndTheLinesPerDayUnit', async () => {
  const result = perDay([{ period: '2026-03', n: 1, value: 10 / 31, added: 10, deleted: 0, changed: 10 }]);

  const outcome = await runWithMetricResult(result, ['git', 'linesChanged', 'perDay', 'monthly']);

  expect(outcome).toMatchObject({
    code: 0,
    stderr: '',
    stdout:
      'period   linesChanged (lines/day)  added  deleted  n\n2026-03  0.3                       10     0        1\n',
  });
});

test('aRangeWithoutWorkingDaysSaysWhyThereIsNoRate', async () => {
  const outcome = await runWithMetricResult(perDay([{ period: 'overall', ...noDays }]), [
    'git',
    'linesChanged',
    'perDay',
    'overall',
  ]);

  expect(outcome.code).toBe(0);
  expect(outcome.stdout).toBe(
    'period   linesChanged (lines/day)  added  deleted  n\noverall  -                         0      0        0\n',
  );
  expect(outcome.stderr).toBe('note: no working days in this range, so there is no daily rate\n');
});

test('aPeriodWithoutWorkingDaysIsExplainedToo', async () => {
  const result = perDay([
    { period: '2026-03-02', ...noDays },
    { period: '2026-03-09', n: 0, value: 0, added: 0, deleted: 0, changed: 0 },
  ]);

  const outcome = await runWithMetricResult(result, ['git', 'linesChanged', 'perDay', 'weekly']);

  expect(outcome.stderr).toBe('note: periods marked - have no working days, so they have no daily rate\n');
});
