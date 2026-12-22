import { InMemoryGitHistorySource, type CommitActivity, type GitDashboard } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard } from '../../src/composition.js';
import { createDashboardApp } from '../../src/http/dashboard-app.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';

const app = { path: 'app', repository: { host: 'gitlab.com', owner: 'acme', name: 'app' } };

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false };
}

async function startGitJob(query: string): Promise<Response> {
  const history = new InMemoryGitHistorySource();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 5, 2), commit('2026-04-14T10:00:00Z', 1, 4)]);
  const adapters = adaptersOver({ gitHistory: history, repositories: locatorOf('/work', () => [app]) });
  const api = createDashboardApp(await composeDashboard(adapters, {}), '/srv/web');
  return api.request(`/api/git/jobs?${query}`, { method: 'POST' });
}

test('aDashboardJobAnswersTheLinesOfEveryPeriod', async () => {
  const response = await startGitJob('period=monthly&since=2026-03-01&until=2026-04-30');
  const body = (await response.json()) as GitDashboard;

  expect(response.status).toBe(200);
  const changed = body.metrics.find(({ id }) => id === 'linesChanged');
  expect(changed?.rows.map((row) => [row.period, row.values['total']])).toEqual([
    ['2026-03', 7],
    ['2026-04', 5],
  ]);
});
