import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

test('theCountOfTheRangeIsTheNumberOfMergedPullRequests', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 1), mergedOn('2026-04-10', 2), mergedOn('2026-04-11', 3)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const api = dashboardServer(
    await composeDashboard(adaptersOver({ pullRequests: source, repositories }), {}),
    '/srv/web',
  );

  const response = await api.request('/api/pr/count?since=2026-04-01&until=2026-04-30');

  expect([response.status, await response.json()]).toEqual([
    200,
    { count: 2, range: { since: '2026-04-01', until: '2026-04-30' } },
  ]);
});
