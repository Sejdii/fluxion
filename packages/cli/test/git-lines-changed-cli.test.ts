import { expect, test } from 'vitest';
import type { GitMetricResult } from '@fluxion/git-history';
import { runWithMetricResult } from '#test/cli-metric.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const result: GitMetricResult = {
  range: { since: '2026-03-01', until: '2026-04-30' },
  rows: [
    { period: '2026-03', n: 2, value: 22, added: 15, deleted: 7, changed: 22 },
    { period: '2026-04', n: 0, value: 0, added: 0, deleted: 0, changed: 0 },
  ],
};

test('printsTheTotalsOfEveryMonthWithAddedDeletedAndChanged', async () => {
  const outcome = await runWithMetricResult(result, ['git', 'linesChanged', 'total', 'monthly']);

  expect(outcome).toMatchObject({
    code: 0,
    stderr: '',
    stdout:
      'period   linesChanged (lines)  added  deleted  n\n2026-03  22                    15     7        2\n2026-04  0                     0      0        0\n',
  });
});

test('theGitFlagsReachTheUseCase', async () => {
  const flags = ['--part', 'added', '--repos', 'app', '--since', '2026-03-01', '--until', '2026-04-30'];

  const outcome = await runWithMetricResult(result, ['git', 'linesChanged', 'total', 'monthly', ...flags]);

  expect(outcome.requests).toEqual([
    {
      family: 'git',
      metric: 'linesChanged',
      statistic: 'total',
      period: 'monthly',
      options: { part: 'added' },
      repos: ['app'],
      since: '2026-03-01',
      until: '2026-04-30',
    },
  ]);
});

test('helpListsLinesChangedAsATotalApartFromPrSize', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', '--help']);

  expect(outcome.stdout).toContain('linesChanged');
  expect(outcome.stdout).toContain('statistics: total, perDay');
});
