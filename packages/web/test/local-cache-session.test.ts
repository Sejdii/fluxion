import type { Dashboard } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { createLoadSession } from '../src/load-session.js';
import { byGroup, fakeSource } from './fake-source.js';
import { memoryStorage } from './memory-storage.js';
import { aDashboard } from './builders/dashboard.js';
import {
  aLocalCacheCoverage,
  aLocalCachePanel,
  aLocalCacheStorage,
  aLocalCacheSummary,
} from './builders/local-cache.js';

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
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => new Date('2026-11-22') });
  session.start();
  await settle();
  return session;
}

test('aLoadedDashboardFetchesTheLocalCacheSummary', async () => {
  const session = await loaded();

  expect(session.getState().localCache).toEqual({ autoSave: false, bytes: 0 });
});

test('savingTheRangeReplacesTheCoverageOfTheShownDashboardAndTheSizeOnDisk', async () => {
  const session = await loaded();

  session.saveRange();
  await settle();

  const { results, localCache, saving } = session.getState();
  const dashboard = results['pr'];
  expect([dashboard?.panels, localCache, saving]).toEqual([
    [aLocalCachePanel(coverage(['2026-10']))],
    { autoSave: false, bytes: 4096 },
    false,
  ]);
});

test('turningAutoSaveOnShowsTheNewSetting', async () => {
  const session = await loaded();

  session.turnAutoSave(true);
  await settle();

  expect(session.getState().localCache).toEqual({ autoSave: true, bytes: 0 });
});

test('theAutoSaveSwitchMovesBeforeTheServerAnswers', async () => {
  const session = await loaded();

  session.turnAutoSave(true);

  expect(session.getState().localCache?.autoSave).toBe(true);
});

test('theAutoSaveSwitchMovesBackWhenTheServerFails', async () => {
  const session = await loaded({ panels: [aLocalCachePanel(coverage([]))] }, { failAutoSave: true });

  session.turnAutoSave(true);
  await settle();

  expect([session.getState().localCache?.autoSave, session.getState().localCacheError]).toEqual([false, 'disk full']);
});

test('turningAutoSaveOnShowsTheCoverageOfTheMonthsItWrote', async () => {
  const session = await loaded();

  session.turnAutoSave(true);
  await settle();

  expect(session.getState().results['pr']?.panels).toEqual([aLocalCachePanel(coverage(['2026-10']))]);
});

test('openingTheStorageDrawerLoadsTheStorageOfTheLocalCache', async () => {
  const session = await loaded();
  session.saveRange();
  await settle();

  session.openStorage();
  await settle();

  expect([session.getState().storageOpen, session.getState().storage]).toEqual([true, fullStorage]);
});

test('closingTheStorageDrawerDropsTheLoadedStorage', async () => {
  const session = await loaded();
  session.openStorage();
  await settle();

  session.closeStorage();

  expect([session.getState().storageOpen, session.getState().storage]).toEqual([false, null]);
});

test('deletingARepositoryUpdatesTheStorageTheSizeOnDiskAndTheCoverage', async () => {
  const session = await loaded();
  session.saveRange();
  await settle();
  session.openStorage();
  await settle();

  session.deleteRepository('github.com/acme/app');
  await settle();

  const { storage, localCache } = session.getState();
  expect([storage, localCache]).toEqual([emptyStorage, { autoSave: false, bytes: 0 }]);
});

test('deletingEverythingEmptiesTheStorage', async () => {
  const session = await loaded();
  session.saveRange();
  await settle();
  session.openStorage();
  await settle();

  session.deleteAll();
  await settle();

  expect(session.getState().storage).toEqual(emptyStorage);
});
