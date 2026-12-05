import type { Dashboard, LocalCacheCoverage } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession, type DashboardSource } from '../src/load-session.js';
import { memoryStorage } from './memory-storage.js';

const coverage = (cached: string[]): LocalCacheCoverage => ({
  months: ['2026-10'],
  inProgress: '2026-11',
  repositories: [{ repository: 'github.com/acme/app', months: ['2026-10'], cached }],
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function loaded(shown: Partial<Dashboard> = { localCache: coverage([]) }, { failAutoSave = false } = {}) {
  const summary = { autoSave: false, bytes: 0 };
  const source: DashboardSource = {
    repositories: async () => [{ path: 'app', name: 'acme/app', host: 'github.com' }],
    count: async () => 5,
    timeZone: async () => null,
    dashboard: async () =>
      ({ ...shown, ...(summary.autoSave ? { localCache: coverage(['2026-10']) } : {}) }) as Dashboard,
    localCache: async () => ({ ...summary }),
    turnAutoSave: async (on) => {
      if (failAutoSave) throw new Error('disk full');
      summary.autoSave = on;
      return { ...summary };
    },
    saveRange: async () => {
      summary.bytes = 4096;
      return coverage(['2026-10']);
    },
  };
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

  const { dashboard, localCache, saving } = session.getState();
  expect([dashboard?.localCache, localCache, saving]).toEqual([
    coverage(['2026-10']),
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
  const session = await loaded({ localCache: coverage([]) }, { failAutoSave: true });

  session.turnAutoSave(true);
  await settle();

  expect([session.getState().localCache?.autoSave, session.getState().localCacheError]).toEqual([false, 'disk full']);
});

test('turningAutoSaveOnShowsTheCoverageOfTheMonthsItWrote', async () => {
  const session = await loaded();

  session.turnAutoSave(true);
  await settle();

  expect(session.getState().dashboard?.localCache).toEqual(coverage(['2026-10']));
});
