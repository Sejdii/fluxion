import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const empty = { n: 0, waiting: { median: null, p90: null }, total: { median: null, p90: null }, lowSample: true };
const hour = { median: 1, p90: null };

const BINS = [
  { lower: 0, upper: 50, n: 1, waiting: hour, total: hour, lowSample: true },
  { lower: 50, upper: 200, ...empty },
  { lower: 200, upper: 500, ...empty },
  { lower: 500, upper: 1000, ...empty },
  { lower: 1000, upper: null, ...empty },
];

test('reviewTimeBySizeOfTheMergedPullRequestsIsPrinted', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 1)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));
  const range = ['--since', '2026-03-01', '--until', '2026-03-31', '--json'];

  const outcome = await outcomeOf(dependencies, ['pr', 'prSize', 'reviewTime', 'overall', ...range]);

  expect({ ...outcome, stdout: JSON.parse(outcome.stdout) as unknown }).toEqual({
    code: 0,
    stderr: '',
    stdout: {
      metric: 'prSize',
      statistic: 'reviewTime',
      period: 'overall',
      range: { since: '2026-03-01', until: '2026-03-31' },
      unit: 'hours',
      n: 1,
      bins: BINS,
    },
  });
});
