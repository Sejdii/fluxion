import type { Dashboard } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { createLoadSession } from '#src/load-session.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import { memoryStorage } from '#test/memory-storage.ts';
import { aDashboard } from '#test/builders/dashboard.ts';
import {
  aLocalCacheCoverage,
  aLocalCachePanel,
  aLocalCacheStorage,
  aLocalCacheSummary,
} from '#test/builders/local-cache.ts';
import { pullRequestsOver } from '#test/builders/products.ts';

const coverage = (cached: string[]) =>
  aLocalCacheCoverage({ repositories: [{ repository: 'github.com/acme/app', months: ['2026-10'], cached }] });

const settle = () => new Promise((resolve) => setImmediate(resolve));

const app = { host: 'github.com', owner: 'acme', name: 'app' };
const fullStorage = aLocalCacheStorage({
  bytes: 4096,
  months: 1,
  repositories: [
    {
      repository: app,
      months: 1,
      cachedMonths: [{ month: '2026-10', bytes: 4096, outdated: false }],
      bytes: 4096,
      outdatedMonths: 0,
      former: false,
    },
  ],
});
const emptyStorage = aLocalCacheStorage();

function storageSource(summary: { bytes: number }) {
  const empty = async () => {
    summary.bytes = 0;
    return emptyStorage;
  };
  return {
    storage: async () => (summary.bytes === 0 ? emptyStorage : fullStorage),
    deleteRepository: empty,
    deleteAll: empty,
  };
}

async function loaded(
  shown: Partial<Dashboard> = { panels: [aLocalCachePanel(coverage([]))] },
  { failAutoSave = false } = {},
) {
  const summary = aLocalCacheSummary();
  const source = fakeSource({
    result: byGroup({
      pr: async () =>
        aDashboard({ ...shown, ...(summary.autoSave ? { panels: [aLocalCachePanel(coverage(['2026-10']))] } : {}) }),
    }),
  });
  const { products, cache } = pullRequestsOver({
    localCache: async () => ({ ...summary }),
    turnAutoSave: async (on) => {
      if (failAutoSave) throw new Error('disk full');
      summary.autoSave = on;
      return { ...summary };
    },
    ...storageSource(summary),
    saveRange: async () => {
      summary.bytes = 4096;
      return coverage(['2026-10']);
    },
  });
  const today = () => new Date('2026-11-22');
  const session = createLoadSession({ source, products, storage: memoryStorage(), today });
  session.start();
  await settle();
  return { session, cache: cache() };
}

test('aLoadedDashboardFetchesTheLocalCacheSummary', async () => {
  const { cache } = await loaded();

  expect(cache.getState().localCache).toEqual({ autoSave: false, bytes: 0 });
});

test('savingTheRangeReplacesTheCoverageOfTheShownDashboardAndTheSizeOnDisk', async () => {
  const { session, cache } = await loaded();

  cache.saveRange();
  await settle();

  const { results } = session.getState();
  const { localCache, saving } = cache.getState();
  const dashboard = results['pr'];
  expect([dashboard?.panels, localCache, saving]).toEqual([
    [aLocalCachePanel(coverage(['2026-10']))],
    { autoSave: false, bytes: 4096 },
    false,
  ]);
});

test('turningAutoSaveOnShowsTheNewSetting', async () => {
  const { cache } = await loaded();

  cache.turnAutoSave(true);
  await settle();

  expect(cache.getState().localCache).toEqual({ autoSave: true, bytes: 0 });
});

test('theAutoSaveSwitchMovesBeforeTheServerAnswers', async () => {
  const { cache } = await loaded();

  cache.turnAutoSave(true);

  expect(cache.getState().localCache?.autoSave).toBe(true);
});

test('theAutoSaveSwitchMovesBackWhenTheServerFails', async () => {
  const { cache } = await loaded({ panels: [aLocalCachePanel(coverage([]))] }, { failAutoSave: true });

  cache.turnAutoSave(true);
  await settle();

  expect([cache.getState().localCache?.autoSave, cache.getState().localCacheError]).toEqual([false, 'disk full']);
});

test('turningAutoSaveOnShowsTheCoverageOfTheMonthsItWrote', async () => {
  const { session, cache } = await loaded();

  cache.turnAutoSave(true);
  await settle();

  expect(session.getState().results['pr']?.panels).toEqual([aLocalCachePanel(coverage(['2026-10']))]);
});

test('openingTheStorageDrawerLoadsTheStorageOfTheLocalCache', async () => {
  const { cache } = await loaded();
  cache.saveRange();
  await settle();

  cache.openStorage();
  await settle();

  expect([cache.getState().storageOpen, cache.getState().storage]).toEqual([true, fullStorage]);
});

test('closingTheStorageDrawerDropsTheLoadedStorage', async () => {
  const { cache } = await loaded();
  cache.openStorage();
  await settle();

  cache.closeStorage();

  expect([cache.getState().storageOpen, cache.getState().storage]).toEqual([false, null]);
});

test('deletingARepositoryUpdatesTheStorageTheSizeOnDiskAndTheCoverage', async () => {
  const { cache } = await loaded();
  cache.saveRange();
  await settle();
  cache.openStorage();
  await settle();

  cache.deleteRepository('github.com/acme/app');
  await settle();

  const { storage, localCache } = cache.getState();
  expect([storage, localCache]).toEqual([emptyStorage, { autoSave: false, bytes: 0 }]);
});

test('deletingEverythingEmptiesTheStorage', async () => {
  const { cache } = await loaded();
  cache.saveRange();
  await settle();
  cache.openStorage();
  await settle();

  cache.deleteAll();
  await settle();

  expect(cache.getState().storage).toEqual(emptyStorage);
});
