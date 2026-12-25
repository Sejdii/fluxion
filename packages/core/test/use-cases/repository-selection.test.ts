import { expect, test } from 'vitest';
import { createDashboardUseCases, UsageError } from '../../src/index.js';
import { world } from './dashboard-world.js';

const april = { since: '2026-04-01', until: '2026-04-30' };

test('theStartingRepositoriesAreListed', async () => {
  const options = await createDashboardUseCases(world().ports).repositories();

  expect(options).toEqual([{ path: 'web', name: 'acme/web', host: 'github.com' }]);
});

test('requestedRepositoriesOverrideTheStartingOnes', async () => {
  const { ports } = world({ repos: ['../outside'] });

  const counted = await createDashboardUseCases(ports).count({ repos: ['web'], ...april });

  expect(counted.count).toBe(1);
});

test('anOutsideRepositoryGivenAtStartCanBeRequested', async () => {
  const { ports } = world({ repos: ['/work/../outside', '../outside'] });

  const counted = await createDashboardUseCases(ports).count({ repos: ['../outside'], ...april });

  expect(counted.count).toBe(2);
});

test('anOutsideRepositoryThatWasNotGivenAtStartIsRefused', async () => {
  const useCases = createDashboardUseCases(world().ports);

  await expect(useCases.count({ repos: ['../outside'] })).rejects.toThrow(
    new UsageError('Repository "../outside" is outside /work'),
  );
});

test('theGroupsOfAnOutsideRepositoryAreRefused', async () => {
  const useCases = createDashboardUseCases(world().ports);

  await expect(useCases.groups({ repos: ['../outside'], refresh: false })).rejects.toThrow(UsageError);
});

test('withNoStartingRepositoriesEveryRepositoryOfTheFolderIsRead', async () => {
  const { ports } = world({ repos: undefined });

  const groups = await createDashboardUseCases(ports).groups({ refresh: false });

  expect(groups.map(({ id }) => id)).toEqual(['pr', 'git']);
});

test('withNoStartingRepositoriesAnOutsideRepositoryIsRefused', async () => {
  const useCases = createDashboardUseCases(world({ repos: undefined }).ports);

  await expect(useCases.count({ repos: ['../outside'] })).rejects.toThrow(UsageError);
});

test('withNoStartingRepositoriesACountReadsTheFolder', async () => {
  const useCases = createDashboardUseCases(world({ repos: undefined }).ports);

  expect((await useCases.count(april)).count).toBe(3);
});
