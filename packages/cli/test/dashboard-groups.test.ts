import type { GroupAvailability } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createDashboardApp, type GroupsQuery } from '../src/http/dashboard-app.js';
import { fakeDashboard } from './fake-dashboard.js';

const groups: GroupAvailability[] = [
  {
    id: 'pr',
    label: 'Pull requests',
    description: 'Merged pull requests',
    chartCount: 7,
    available: false,
    reason: 'No gh',
  },
];

function world() {
  const queries: GroupsQuery[] = [];
  const api = createDashboardApp(
    fakeDashboard({
      groups: (query) => {
        queries.push(query);
        return Promise.resolve(groups);
      },
    }),
    '/srv/web',
  );
  return { api, queries };
}

test('apiGroupsAnswersTheGroups', async () => {
  const response = await world().api.request('/api/groups');

  expect([response.status, await response.json()]).toEqual([200, { groups }]);
});

test('apiGroupsAsksForTheRequestedRepositories', async () => {
  const { api, queries } = world();

  await api.request('/api/groups?repos=app,lib');

  expect(queries).toEqual([{ repos: ['app', 'lib'], refresh: false }]);
});

test('apiGroupsPassesARefreshOn', async () => {
  const { api, queries } = world();

  await api.request('/api/groups?refresh=true');

  expect(queries).toEqual([{ refresh: true }]);
});
