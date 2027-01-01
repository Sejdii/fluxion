import { expect, test } from 'vitest';
import {
  createDashboardUseCases,
  InMemorySprintSetting,
  UsageError,
  type GroupQuery,
  type GroupResult,
  type MetricGroup,
  type RepositoryChoices,
  type WorkSchedule,
} from '#src/domain/index.ts';

const web = { path: 'web', name: 'acme/web', host: 'github.com' };
const api = { path: 'api', name: 'acme/api', host: 'github.com' };
const repositories: RepositoryChoices = {
  options: () => Promise.resolve([web, api]),
  optionsOf: (paths) => Promise.resolve(paths ? [web, api].filter(({ path }) => paths.includes(path)) : [web, api]),
};
const monthly = { period: 'monthly', since: '2026-04-01', until: '2026-04-30' };

const result: GroupResult = {
  period: 'monthly',
  range: { since: '2026-04-01', until: '2026-04-30' },
  n: 3,
  fetchedAt: '2026-05-20T10:00:00Z',
  dayPeriodMaxMonths: 3,
  dayHours: 24,
  repositories: ['acme/web'],
  metrics: [],
};

function deployments(start?: { workSchedule?: WorkSchedule }) {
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
  const sprint = new InMemorySprintSetting();
  const useCases = createDashboardUseCases({ groups: [group], repositories, sprint, ...(start ? { start } : {}) });
  return { useCases, seen, sprint };
}

test('anAddedGroupIsReadWithTheQuery', async () => {
  const { useCases, seen } = deployments();

  const read = await useCases.read('deploys', { ...monthly, repos: ['web'] });

  expect([read, seen.queries]).toEqual([result, [{ ...monthly, repos: ['web'] }]]);
});

test('anAddedGroupIsListedWithItsAvailability', async () => {
  const { useCases } = deployments();

  expect([useCases.groupIds, await useCases.groups({ repos: ['web'], refresh: false })]).toEqual([
    ['deploys'],
    [
      {
        id: 'deploys',
        label: 'Deployments',
        description: 'Deployments of the selected repositories',
        noun: 'deployments',
        loadingMessages: ['Reading deployments…'],
        options: [],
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

test('theReasonNamesEveryRepositoryThatCannotServeTheGroup', async () => {
  const { useCases } = deployments();

  const [group] = await useCases.groups({ refresh: false });

  expect(group?.reason).toBe('acme/web is never deployed; acme/api is never deployed');
});

test('theRepositoriesAreTheChoices', async () => {
  const { useCases } = deployments();

  expect(await useCases.repositories()).toEqual([web, api]);
});

test('anUnknownMetricGroupIsAUsageError', async () => {
  const { useCases } = deployments();

  await expect(useCases.read('nope', monthly)).rejects.toThrow(new UsageError('Unknown metric group "nope"'));
});

test('theStartingWorkScheduleIsUsedWhenTheQueryGivesNone', async () => {
  const schedule: WorkSchedule = { days: ['mon', 'tue'], start: '09:00', end: '17:00', timeZone: 'Europe/Warsaw' };
  const { useCases, seen } = deployments({ workSchedule: schedule });

  await useCases.read('deploys', monthly);

  expect([useCases.timeZone, seen.queries]).toEqual(['Europe/Warsaw', [{ ...monthly, workSchedule: schedule }]]);
});

test('theSprintPeriodIsReadWithTheSetSprint', async () => {
  const { useCases, seen, sprint } = deployments();
  const cadence = { start: '2026-04-06', end: '2026-04-17' };
  await sprint.set(cadence);

  await useCases.read('deploys', { ...monthly, period: 'sprint' });

  expect(seen.queries[0]?.sprint).toEqual(cadence);
});
