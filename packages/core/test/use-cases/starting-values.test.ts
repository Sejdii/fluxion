import { expect, test } from 'vitest';
import {
  createDashboardUseCases,
  readStartingValues,
  UsageError,
  type Dashboard,
  type Migration,
  type WorkSchedule,
} from '../../src/index.js';
import { world } from './dashboard-world.js';

const april = { since: '2026-04-01', until: '2026-04-30' };
const atStart: WorkSchedule = { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'Europe/Warsaw' };
const requested: WorkSchedule = { days: ['tue'], start: '08:00', end: '16:00', timeZone: 'UTC' };

const migrationsIn = (file: string, migration: Migration) => (path?: string) =>
  Promise.resolve(path === file ? [migration] : []);

async function scheduleOf(workSchedule?: WorkSchedule | null) {
  const { ports } = world({ workSchedule: atStart });
  const query = { period: 'monthly', ...april, ...(workSchedule === undefined ? {} : { workSchedule }) };
  return ((await createDashboardUseCases(ports).read('pr', query)) as Dashboard).workSchedule;
}

test('theStartingChoicesAreKeptWithTheMigrationsOfTheStartingFile', async () => {
  const web = { host: 'github.com', owner: 'acme', name: 'web' };
  const migration: Migration = { repository: web, from: '2026-03-10', former: [] };
  const readMigrations = migrationsIn('moves.yaml', migration);

  const start = await readStartingValues({ readMigrations }, { repos: ['web'], migration: 'moves.yaml' });

  expect(start).toEqual({ repos: ['web'], migration: 'moves.yaml', migrations: [migration] });
});

test('aRequestWithoutAWorkScheduleUsesTheStartingOne', async () => {
  expect(await scheduleOf()).toEqual(atStart);
});

test('aRequestedWorkScheduleOverridesTheStartingOne', async () => {
  expect(await scheduleOf(requested)).toEqual(requested);
});

test('aRequestCanTurnTheStartingWorkScheduleOff', async () => {
  expect(await scheduleOf(null)).toBeUndefined();
});

test('theStartingTimeZoneIsThatOfTheStartingWorkSchedule', () => {
  expect(createDashboardUseCases(world({ workSchedule: atStart }).ports).timeZone).toBe('Europe/Warsaw');
});

test('withNoStartingValuesThereIsNoStartingTimeZone', () => {
  const { ports } = world();
  delete ports.start;

  expect(createDashboardUseCases(ports).timeZone).toBeNull();
});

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
