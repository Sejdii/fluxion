import type { DashboardQuery } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

test('anOptionWithAllowedValuesIsReadAsItsValue', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = createDashboardServer(fakeDependencies({ dashboard: { read } }), {
    staticRoot: '/srv/web',
  });

  await api.request('/api/git/jobs?period=monthly&part=added', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { part: 'added' } }]);
});

test('anUnknownValueOfAnOptionIsABadRequestNamingTheAllowedOnes', async () => {
  const api = createDashboardServer(fakeDependencies(), { staticRoot: '/srv/web' });

  const response = await api.request('/api/git/jobs?period=monthly&part=bogus', { method: 'POST' });

  expect({ status: response.status, body: (await response.json()) as unknown }).toEqual({
    status: 400,
    body: { error: 'Unknown part "bogus". Allowed: changed, added, deleted' },
  });
});

test('anEmptyValueIsReadAsNotGiven', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = createDashboardServer(fakeDependencies({ dashboard: { read } }), { staticRoot: '/srv/web' });

  await api.request('/api/git/jobs?period=monthly&part=', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly' }]);
});
