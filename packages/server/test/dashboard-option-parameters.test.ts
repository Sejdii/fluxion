import type { DashboardQuery, DashboardUseCases } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

function serverOver(dashboard: Partial<DashboardUseCases>) {
  return createDashboardServer(fakeDependencies({ dashboard }), { staticRoot: '/srv/web' });
}

test('theModeIsARequestParameter', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ read });

  await api.request('/api/pr/jobs?period=monthly&onlyAuthor=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { onlyAuthor: true } }]);
});

test('theGitHistoryModeIsARequestParameter', async () => {
  const reads: [string, DashboardQuery][] = [];
  const read = (group: string, query: DashboardQuery) => {
    reads.push([group, query]);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ read });

  await api.request('/api/git/jobs?period=monthly&onlyAuthor=true', { method: 'POST' });

  expect(reads).toEqual([['git', { period: 'monthly', options: { onlyAuthor: true } }]]);
});

test('includeAgentsIsARequestParameter', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ read });

  await api.request('/api/pr/jobs?period=monthly&includeAgents=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { includeAgents: true } }]);
});
