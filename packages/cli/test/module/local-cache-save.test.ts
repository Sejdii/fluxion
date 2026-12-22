import {
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type LocalCacheCoverage,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard, composeRunners } from '../../src/composition.js';
import { createDashboardApp } from '../../src/http/dashboard-app.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';
import { mergedOn, web } from './merged-pull-request.js';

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
  const api = createDashboardApp(await composeDashboard(adapters, {}), '/srv/web');

  const response = await api.request(`/api/local-cache/jobs?${view}`, { method: 'POST' });

  const coverage = (await response.json()) as LocalCacheCoverage;
  expect([response.status, coverage.repositories[0]?.cached]).toEqual([200, ['2026-04']]);
  expect(adapters.localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});

test('withAutoSaveTurnedOnAQueryWritesTheEndedMonthsItFetches', async () => {
  const adapters = world();
  const runners = composeRunners(adapters);

  await outcomeOf(runners, ['cache', 'auto', 'on']);
  const outcome = await outcomeOf(runners, ['pr', 'prsMerged', 'total', 'monthly', '--since', '2026-04-01']);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'period                 prsMerged  n\n2026-04                1          1\n2026-05 (in progress)  1          1\n',
  });
  expect(await adapters.autoSave.isOn()).toBe(true);
  expect((await adapters.localCache.usage()).map((usage) => [usage.repository, usage.months])).toEqual([[web, 1]]);
  expect(adapters.localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});
