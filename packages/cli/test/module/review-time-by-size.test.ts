import { InMemoryPullRequestSource } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeCli } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';
import { mergedOn, web } from './merged-pull-request.js';

test('reviewTimeBySizeOfTheMergedPullRequestsIsPrinted', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 1)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));
  const range = ['--since', '2026-03-01', '--until', '2026-03-31', '--json'];

  const outcome = await outcomeOf(dependencies, ['pr', 'prSize', 'reviewTime', 'overall', ...range]);

  expect(JSON.parse(outcome.stdout)).toMatchObject({ unit: 'hours', n: 1 });
});
