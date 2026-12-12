import { DataError, type Dashboard } from '@fluxion/core';
import { unusedLocalCache } from './unused-runners.js';
import { expect, test } from 'vitest';
import { createDashboardApp, type DashboardQuery } from '../src/http/dashboard-app.js';

const facts = { repositories: ['team/web'], treatedAsNew: ['team/api'], notFound: ['github.com/team/web'] };

const migrated: Dashboard = {
  period: 'monthly',
  range: { since: '2026-02-01', until: '2026-04-30' },
  n: 0,
  fetchedAt: '2026-05-01T00:00:00Z',
  lowSampleThreshold: 5,
  dayPeriodMaxMonths: 12,
  repositories: ['team/web'],
  migration: facts,
  metrics: [],
};

function appAnswering(query: (query: DashboardQuery) => Promise<Dashboard>) {
  const unused = () => Promise.reject(new Error('not used'));
  return createDashboardApp(
    {
      read: (_group, request) => query(request),
      count: unused,
      refresh: unused,
      repositories: unused,
      groups: unused,
      timeZone: null,
      localCache: unusedLocalCache,
    },
    '/nowhere',
  );
}

test('theDashboardApiCarriesTheMigrationFacts', async () => {
  const app = appAnswering(() => Promise.resolve(migrated));

  const response = await app.request('/api/pr/jobs?period=monthly', { method: 'POST' });

  expect(await response.json()).toMatchObject({ migration: facts });
});

test('anUnreadableFormerRepositoryIsAnsweredAsADataProblem', async () => {
  const app = appAnswering(() => Promise.reject(new DataError('team/web: former repository a/b/c was not found')));

  const response = await app.request('/api/pr/jobs?period=monthly', { method: 'POST' });

  expect([response.status, await response.json()]).toEqual([
    502,
    { error: 'team/web: former repository a/b/c was not found' },
  ]);
});
