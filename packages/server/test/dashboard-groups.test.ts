import type { GroupAvailability, GroupsQuery } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

const groups: GroupAvailability[] = [
  {
    id: 'pr',
    label: 'Pull requests',
    description: 'Merged pull requests',
    noun: 'merged PRs',
    loadingMessages: ['Reading…', { counted: 'Fetching {count}…', uncounted: 'Fetching…' }],
    options: ['includeAgents', 'onlyAuthor'],
    chartCount: 7,
    available: false,
    reason: 'No gh',
  },
];

function world() {
  const queries: GroupsQuery[] = [];
  const api = createDashboardServer(
    fakeDependencies({
      dashboard: {
        groups: (query) => {
          queries.push(query);
          return Promise.resolve(groups);
        },
      },
    }),
    { staticRoot: '/srv/web' },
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
