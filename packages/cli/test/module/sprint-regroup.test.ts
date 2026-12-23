import { InMemoryPullRequestSource, InMemorySprintSetting, type Dashboard } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../../src/composition.js';
import { createDashboardApp } from '../../src/http/dashboard-app.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { mergedOn, web } from './merged-pull-request.js';

test('settingTheSprintRegroupsTheResultsWithoutRestarting', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-05-05', 1), mergedOn('2026-05-12', 2)]);
  const sprint = new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' });
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const adapters = adaptersOver({ pullRequests: source, repositories, sprint });
  const api = createDashboardApp(await composeDashboard(adapters, {}), '/srv/web');
  const labels = async () => {
    const query = 'period=sprint&since=2026-05-04&until=2026-05-31';
    const response = await api.request(`/api/pr/jobs?${query}`, { method: 'POST' });
    return ((await response.json()) as Dashboard).metrics[0]?.rows.map((row) => row.period);
  };
  const before = await labels();

  const set = await api.request('/api/sprint', {
    method: 'PUT',
    body: JSON.stringify({ start: '2026-05-11', end: '2026-05-17' }),
  });

  expect({ status: set.status, stored: await sprint.get(), before, after: await labels() }).toEqual({
    status: 200,
    stored: { start: '2026-05-11', end: '2026-05-17' },
    before: ['2026-05-04', '2026-05-18'],
    after: ['2026-05-04', '2026-05-11', '2026-05-18', '2026-05-25'],
  });
});
