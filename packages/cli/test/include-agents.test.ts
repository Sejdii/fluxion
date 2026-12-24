import { expect, test } from 'vitest';
import { createDashboardApp, type DashboardQuery } from '../src/http/dashboard-app.js';
import { fakeDashboard } from './fake-dashboard.js';
import { runWithMetricResult } from './cli-metric.js';

test('includeAgentsIsAFlagOfTheMetricCommand', async () => {
  const result = { range: { since: '2026-01-01', until: '2026-01-31' }, rows: [] };

  const { requests } = await runWithMetricResult(result, ['pr', 'comments', 'total', 'monthly', '--include-agents']);

  expect(requests).toMatchObject([{ options: { includeAgents: true } }]);
});

test('includeAgentsIsARequestParameterOfTheDashboardApi', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = createDashboardApp(fakeDashboard({ read }), '/srv/web');

  await api.request('/api/pr/jobs?period=monthly&includeAgents=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { includeAgents: true } }]);
});
