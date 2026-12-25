import type { DashboardQuery } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createDashboardServer } from '../src/index.js';
import { fakeDependencies } from './fake-dependencies.js';

test('anOptionWithAllowedValuesIsReadAsItsValue', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = createDashboardServer(fakeDependencies({ dashboard: { read } }), {
    staticRoot: '/srv/web',
    metricOptions: [{ name: 'part', help: '', allowed: ['both', 'added'] }],
  });

  await api.request('/api/git/jobs?period=monthly&part=added', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { part: 'added' } }]);
});
