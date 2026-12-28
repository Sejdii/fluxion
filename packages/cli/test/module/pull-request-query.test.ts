import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

test('aPullRequestQueryPrintsTheMergedPullRequestsOfEveryMonth', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 1), mergedOn('2026-04-10', 2), mergedOn('2026-04-11', 3)]);
  const dependencies = composeCli(
    adaptersOver({ pullRequests: source, repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]) }),
  );
  const range = ['--since', '2026-03-01', '--until', '2026-04-30'];

  const outcome = await outcomeOf(dependencies, ['pr', 'prsMerged', 'total', 'monthly', ...range]);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'period   prsMerged  n\n2026-03  1          1\n2026-04  2          2\n',
  });
});
