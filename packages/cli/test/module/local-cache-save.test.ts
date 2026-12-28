import {
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type LocalCacheCoverage,
} from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeDashboard, composeCli, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const april = { since: '2026-04-01', until: '2026-04-30' };
const view = 'period=monthly&since=2026-04-01&until=2026-05-20';

function world() {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-04-10'), mergedOn('2026-05-10')]);
  return adaptersOver({
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
  });
}

test('savingTheRangeOfADashboardViewWritesItsEndedMonths', async () => {
  const adapters = world();
  const api = dashboardServer(await composeDashboard(adapters, {}), '/srv/web');

  const response = await api.request(`/api/local-cache/jobs?${view}`, { method: 'POST' });

  const coverage = (await response.json()) as LocalCacheCoverage;
  expect([response.status, coverage.repositories[0]?.cached]).toEqual([200, ['2026-04']]);
  expect(adapters.localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});

test('withAutoSaveTurnedOnAQueryWritesTheEndedMonthsItFetches', async () => {
  const adapters = world();
  const dependencies = composeCli(adapters);

  await outcomeOf(dependencies, ['cache', 'auto', 'on']);
  const outcome = await outcomeOf(dependencies, ['pr', 'prsMerged', 'total', 'monthly', '--since', '2026-04-01']);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'period                                prsMerged  n\n2026-04                               1          1\n2026-05 (in progress) partial period  1          1\n',
  });
  expect(await adapters.autoSave.isOn()).toBe(true);
  expect((await adapters.localCache.usage()).map((usage) => [usage.repository, usage.months])).toEqual([[web, 1]]);
  expect(adapters.localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});
