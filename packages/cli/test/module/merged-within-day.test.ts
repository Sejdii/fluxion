import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';
import { mergedOn, web } from './merged-pull-request.js';

const QUERY = ['pr', 'mergedWithinDay', 'share', 'monthly', '--since', '2026-03-01', '--until', '2026-03-31'];

test('theShareFollowsTheWorkScheduleFlags', async () => {
  const source = new InMemoryPullRequestSource();
  const fridayToMonday = { createdAt: '2026-03-06T14:00:00Z', mergedAt: '2026-03-09T14:00:00Z' };
  source.set(web, [{ ...mergedOn('2026-03-09', 1), ...fridayToMonday }]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));

  const clock = await outcomeOf(dependencies, QUERY);
  const working = await outcomeOf(dependencies, [...QUERY, '--work-hours', '08:00-16:00', '--timezone', 'UTC']);

  expect(clock.stdout).toContain('2026-03  0.0% (low n)');
  expect(working.stdout).toContain('2026-03  100.0% (low n)');
});
