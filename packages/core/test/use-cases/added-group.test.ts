import { expect, test } from 'vitest';
import {
  createDashboardUseCases,
  InMemorySprintSetting,
  type GroupQuery,
  type GroupResult,
  type MetricGroup,
} from '../../src/index.js';
import { checkoutsAt } from './in-memory-folder.js';

const web = { host: 'github.com', owner: 'acme', name: 'web' };
const monthly = { period: 'monthly', since: '2026-04-01', until: '2026-04-30' };

const result: GroupResult = {
  period: 'monthly',
  range: { since: '2026-04-01', until: '2026-04-30' },
  n: 3,
  fetchedAt: '2026-05-20T10:00:00Z',
  dayPeriodMaxMonths: 3,
  repositories: ['acme/web'],
  metrics: [],
};

function deployments() {
  const seen = { queries: [] as GroupQuery[], refreshes: 0, rechecks: 0 };
  const group: MetricGroup = {
    listing: {
      id: 'deploys',
      label: 'Deployments',
      description: 'Deployments of the selected repositories',
      noun: 'deployments',
      loadingMessages: () => ['Reading deployments…'],
      metrics: () => [],
      chartCount: () => 1,
    },
    unavailableReason: ({ name }) => Promise.resolve(`${name} is never deployed`),
    read: (query) => {
      seen.queries.push(query);
      return Promise.resolve(result);
    },
    recheckAvailability: () => (seen.rechecks += 1),
    refresh: () => Promise.resolve(void (seen.refreshes += 1)),
  };
  const useCases = createDashboardUseCases({
    groups: [group],
    repositories: checkoutsAt({ web }),
    sprint: new InMemorySprintSetting(),
  });
  return { useCases, seen };
}

test('anAddedGroupIsReadWithTheQuery', async () => {
  const { useCases, seen } = deployments();

  const read = await useCases.read('deploys', { ...monthly, repos: ['web'] });

  expect([read, seen.queries]).toEqual([result, [{ ...monthly, repos: ['web'] }]]);
});

test('anAddedGroupIsListedWithItsAvailability', async () => {
  const { useCases } = deployments();

  expect([useCases.groupIds, await useCases.groups({ refresh: false })]).toEqual([
    ['deploys'],
    [
      {
        id: 'deploys',
        label: 'Deployments',
        description: 'Deployments of the selected repositories',
        noun: 'deployments',
        loadingMessages: ['Reading deployments…'],
        includeAgents: false,
        chartCount: 1,
        available: false,
        reason: 'acme/web is never deployed',
      },
    ],
  ]);
});

test('anAddedGroupIsRefreshedWithTheDashboard', async () => {
  const { useCases, seen } = deployments();

  await useCases.refresh();

  expect(seen.refreshes).toBe(1);
});

test('anAddedGroupRechecksItsAvailabilityWhenTheGroupsAreRefreshed', async () => {
  const { useCases, seen } = deployments();

  await useCases.groups({ refresh: true });

  expect([seen.rechecks, seen.refreshes]).toEqual([1, 0]);
});
