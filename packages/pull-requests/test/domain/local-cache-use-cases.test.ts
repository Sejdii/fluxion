import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemorySprintSetting } from '@fluxion/insight';
import { InMemoryAgentListSetting } from '@fluxion/people';
import {
  createFetchedActivity,
  createLocalCacheUseCases,
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  type SaveOutcome,
} from '#src/domain/index.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';
import { mergedOn, sourceWith } from '#test/domain/repositories/migration-fixtures.ts';

const web = { host: 'github.com', owner: 'acme', name: 'web' };
const outside = { host: 'github.com', owner: 'acme', name: 'outside' };

function world() {
  const stores = {
    pullRequests: sourceWith([web, mergedOn('2026-04-10')], [outside, mergedOn('2026-04-11', '2026-04-12')]),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
  };
  const now = () => new Date('2026-05-20T10:00:00Z');
  const ports = {
    ...stores,
    fetchedActivity: createFetchedActivity({ ...stores, now }),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: checkoutsAt({ web, '../outside': outside }),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    now,
    start: { repos: ['web'], migrations: [] },
  };
  return { ...stores, ports };
}

const april = { since: '2026-04-01', until: '2026-04-30' };

test('savingARangeReportsEachSavedMonth', async () => {
  const { ports, localCache } = world();
  const reported: SaveOutcome[] = [];

  await createLocalCacheUseCases(ports).saveRange({ ...april, repos: ['web'], force: false }, (outcome) =>
    reported.push(outcome),
  );

  expect(reported).toEqual([{ status: 'saved', repository: 'github.com/acme/web', days: april, pullRequests: 1 }]);
  expect(localCache.savedPullRequests(web, april)).toEqual(mergedOn('2026-04-10'));
});

test('savingTheViewedRangeAnswersItsCoverage', async () => {
  const { ports } = world();

  const coverage = await createLocalCacheUseCases(ports).saveViewedRange({ period: 'monthly', ...april });

  expect(coverage.repositories).toEqual([
    { repository: 'github.com/acme/web', months: ['2026-04'], cached: ['2026-04'] },
  ]);
});

test('turningAutoSaveOnSavesTheMonthsTheDashboardHasFetched', async () => {
  const { ports, localCache } = world();
  await ports.fetchedActivity.mergedPullRequests(web, april);
  const useCases = createLocalCacheUseCases(ports);

  await useCases.turnAutoSave(true);

  expect((await useCases.status()).autoSave).toBe(true);
  expect(localCache.savedPullRequests(web, april)).toEqual(mergedOn('2026-04-10'));
});

test('turningAutoSaveOffSavesNothing', async () => {
  const { ports } = world();
  await ports.fetchedActivity.mergedPullRequests(web, april);
  const useCases = createLocalCacheUseCases(ports);

  await useCases.turnAutoSave(false);

  expect((await useCases.storage()).months).toBe(0);
});

test('clearingTheLocalCacheAnswersWhatWasDeleted', async () => {
  const { ports } = world();
  const useCases = createLocalCacheUseCases(ports);
  await useCases.saveRange({ ...april, repos: ['web'], force: false }, () => undefined);

  const cleared = await useCases.clear(web);

  expect([cleared.months, (await useCases.storage()).months]).toEqual([1, 0]);
});

test('aRangeWithoutDaysSavesTheDefaultRange', async () => {
  const { ports } = world();

  const outcomes = await createLocalCacheUseCases(ports).saveRange({ repos: ['web'], force: false }, () => undefined);

  expect(outcomes.map(({ days }) => days.since)).toContain('2026-04-01');
});

test('anEmptyFirstDayIsRefusedAndNothingIsSaved', async () => {
  const { ports, localCache } = world();
  const range = { since: '', repos: ['web'], force: false };

  await expect(createLocalCacheUseCases(ports).saveRange(range, () => undefined)).rejects.toThrow('Invalid date ""');
  expect(await localCache.usage()).toEqual([]);
});
