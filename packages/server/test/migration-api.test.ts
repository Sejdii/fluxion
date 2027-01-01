import { DataError, type DashboardQuery } from '@fluxion/insight';
import type { Dashboard, MigrationPanel } from '@fluxion/pull-requests';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';

const facts = { repositories: ['team/web'], treatedAsNew: ['team/api'], notFound: ['github.com/team/web'] };

const panel: MigrationPanel = { kind: 'migration', migration: facts };

const migrated: Dashboard = {
  period: 'monthly',
  range: { since: '2026-02-01', until: '2026-04-30' },
  n: 0,
  fetchedAt: '2026-05-01T00:00:00Z',
  lowSampleThreshold: 5,
  dayPeriodMaxMonths: 12,
  dayHours: 24,
  repositories: ['team/web'],
  panels: [panel],
  metrics: [],
};

function appAnswering(query: (query: DashboardQuery) => Promise<Dashboard>) {
  return createDashboardServer(fakeDependencies({ dashboard: { read: (_group, request) => query(request) } }), {
    staticRoot: '/nowhere',
  });
}

test('theDashboardApiCarriesTheMigrationFacts', async () => {
  const app = appAnswering(() => Promise.resolve(migrated));

  const response = await app.request('/api/pr/jobs?period=monthly', { method: 'POST' });

  expect(await response.json()).toMatchObject({ panels: [panel] });
});

test('anUnreadableFormerRepositoryIsAnsweredAsADataProblem', async () => {
  const app = appAnswering(() => Promise.reject(new DataError('team/web: former repository a/b/c was not found')));

  const response = await app.request('/api/pr/jobs?period=monthly', { method: 'POST' });

  expect([response.status, await response.json()]).toEqual([
    502,
    { error: 'team/web: former repository a/b/c was not found' },
  ]);
});
