import type { Dashboard, DashboardProgress } from '@fluxion/core';
import { expect, test, vi } from 'vitest';
import { loadSettings } from '../src/dashboard-settings.js';
import { createLoadSession, type DashboardSource } from '../src/load-session.js';
import type { Query } from '../src/query.js';
import { memoryStorage } from './memory-storage.js';

const today = new Date('2026-11-22T15:00:00Z');
const serverSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
const tuesdays = { ...serverSchedule, days: ['tue' as const] };

interface Pending {
  query: Query;
  refresh: boolean;
  signal: AbortSignal | undefined;
  progress(progress: DashboardProgress): void;
  resolve(dashboard?: Partial<Dashboard>): void;
  reject(error: Error): void;
}

function fakeSource(count = 5) {
  const loads: Pending[] = [];
  const source: DashboardSource = {
    localCache: async () => ({ autoSave: false, bytes: 0 }),
    turnAutoSave: () => Promise.reject(new Error('not used')),
    saveRange: () => Promise.reject(new Error('not used')),
    storage: () => new Promise(() => undefined),
    deleteRepository: () => new Promise(() => undefined),
    deleteAll: () => new Promise(() => undefined),
    repositories: async () => [{ path: 'app', name: 'acme/app', host: 'github.com' }],
    count: async () => count,
    groups: async () => [{ id: 'pr', label: 'Pull requests', description: 'PRs', available: true }],
    timeZone: async () => null,
    sprint: async () => null,
    saveSprint: () => Promise.reject(new Error('not used')),
    gitDashboard: () => Promise.reject(new Error('not used')),
    dashboard: (query, refresh, { signal, onProgress } = {}) =>
      new Promise((resolve, reject) => {
        loads.push({
          query,
          refresh,
          signal,
          progress: (progress) => onProgress?.(progress),
          resolve: (dashboard = {}) => resolve(dashboard as Dashboard),
          reject,
        });
      }),
  };
  return { source, loads };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function started(count?: number, storage = memoryStorage()) {
  const { source, loads } = fakeSource(count);
  const session = createLoadSession({ source, storage, today: () => today });
  session.start();
  await settle();
  const load = (index: number) => loads[index] as Pending;
  return { session, storage, loads, load };
}

async function loaded(count?: number) {
  const context = await started(count);
  context.load(0).resolve({ workSchedule: serverSchedule });
  await settle();
  return context;
}

function changedQuery(session: { getState(): { query: Query | null } }, change: Partial<Query>): Query {
  return { ...(session.getState().query as Query), ...change };
}

test('startingLoadsThePreselectedRepositoriesOverTheDefaultRange', async () => {
  const { load } = await started();

  expect(load(0).query).toEqual({ repos: ['app'], since: '2025-12-01', until: '2026-11-22', period: 'monthly' });
});

test('aStartingLoadShowsTheCountOfItsPullRequests', async () => {
  const { session } = await started();

  expect(session.getState()).toMatchObject({ loading: true, pullRequestCount: 5 });
});

test('startingAppliesTheRememberedSettings', async () => {
  const { load } = await started(5, memoryStorage({ 'fluxion.workSchedule': JSON.stringify(tuesdays) }));

  expect(load(0).query).toMatchObject({ since: '2025-12-01', workSchedule: tuesdays });
});

test('startingIgnoresTheFormerComparisonSettings', async () => {
  const { load } = await started(5, memoryStorage({ 'fluxion.compare': 'never', 'fluxion.largeLoadThreshold': '4' }));

  expect(load(0).query).toEqual({ repos: ['app'], since: '2025-12-01', until: '2026-11-22', period: 'monthly' });
});

test('aFinishedLoadShowsTheDashboardWithTheScheduleTheServerUsed', async () => {
  const { session } = await loaded();

  expect(session.getState()).toMatchObject({
    loading: false,
    error: null,
    dashboard: { workSchedule: serverSchedule },
    query: { workSchedule: serverSchedule },
  });
});

test('aLoadOfUnchosenSettingsRemembersNothing', async () => {
  const { storage } = await loaded();

  expect(loadSettings(storage)).toEqual({});
});

test('aSuccessfulLoadRemembersTheChosenSettings', async () => {
  const { session, storage, load } = await loaded();

  session.apply(changedQuery(session, { workSchedule: tuesdays }));
  load(1).resolve();
  await settle();

  expect(loadSettings(storage)).toEqual({ workSchedule: tuesdays });
});

test('aFailedLoadShowsTheError', async () => {
  const { session, load } = await started();

  load(0).reject(new Error('boom'));
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, error: 'boom' });
});

test('aFailedLoadRemembersNothing', async () => {
  const { session, storage, load } = await started();

  session.apply(changedQuery(session, { workSchedule: tuesdays }));
  load(1).reject(new Error('boom'));
  await settle();

  expect(loadSettings(storage)).toEqual({});
});

async function superseded() {
  const context = await started();
  context.session.apply(changedQuery(context.session, { workSchedule: null }));
  context.session.apply(changedQuery(context.session, { workSchedule: tuesdays }));
  context.load(2).resolve({ repos: ['newer'] } as Partial<Dashboard>);
  await settle();
  return context;
}

test('aSupersededLoadIsNotShown', async () => {
  const { session, load } = await superseded();

  load(1).resolve({ repos: ['older'] } as Partial<Dashboard>);
  load(1).progress({ fetchedMonths: 1, totalMonths: 12 });
  await settle();

  expect(session.getState()).toMatchObject({ dashboard: { repos: ['newer'] }, progress: null });
});

test('aSupersededLoadIsNotRemembered', async () => {
  const { storage, load } = await superseded();

  load(1).resolve();
  await settle();

  expect(loadSettings(storage).workSchedule).toEqual(tuesdays);
});

test('aNewLoadAbortsTheOneItSupersedes', async () => {
  const { session, load } = await started();

  session.apply(changedQuery(session, { workSchedule: tuesdays }));

  expect(load(0).signal?.aborted).toBe(true);
});

test('theRunningLoadReportsItsProgress', async () => {
  const { session, load } = await started();

  load(0).progress({ fetchedMonths: 1, totalMonths: 12 });

  expect(session.getState().progress).toEqual({ fetchedMonths: 1, totalMonths: 12 });
});

test('cancellingStopsTheLoadAndIgnoresItsResult', async () => {
  const { session, load } = await started();

  session.cancel();
  load(0).resolve();
  await settle();

  expect(load(0).signal?.aborted).toBe(true);
  expect(session.getState()).toMatchObject({ loading: false, cancelled: true, error: null, dashboard: null });
});

test('cancellingBeforeTheRepositoriesArriveStartsNoLoad', async () => {
  const { source, loads } = fakeSource();
  const session = createLoadSession({ source, storage: undefined, today: () => today });

  session.start();
  session.cancel();
  await settle();

  expect(loads).toHaveLength(0);
  expect(session.getState()).toMatchObject({ loading: false, error: 'Loading cancelled.' });
});

test('aQueryAlreadyLoadedIsAnsweredWithoutFetchingAgain', async () => {
  const { session, loads, load } = await loaded();
  const first = session.getState().query as Query;
  session.apply({ ...first, period: 'weekly' });
  load(1).resolve();
  await settle();

  session.apply({ ...first, workSchedule: undefined });
  await settle();

  expect(loads).toHaveLength(2);
  expect(session.getState()).toMatchObject({ loading: false, query: { period: 'monthly' } });
});

test('refreshingFetchesAgainAndAsksTheServerToRefresh', async () => {
  const { session, load } = await loaded();

  session.refresh();
  await settle();

  expect(load(1).refresh).toBe(true);
});

test('retryingAfterAFailureLoadsTheSameQueryAgain', async () => {
  const { session, load } = await started();
  load(0).reject(new Error('boom'));
  await settle();

  session.retry();

  expect(load(1).query).toEqual(load(0).query);
  expect(session.getState()).toMatchObject({ loading: true, error: null });
});

async function failedStart() {
  const { source, loads } = fakeSource();
  const repositories = source.repositories;
  source.repositories = () => Promise.reject(new Error('offline'));
  const session = createLoadSession({ source, storage: undefined, today: () => today });
  session.start();
  await settle();
  source.repositories = repositories;
  return { session, loads };
}

test('aFailedStartShowsTheError', async () => {
  const { session } = await failedStart();

  expect(session.getState()).toMatchObject({ loading: false, error: 'offline' });
});

test('retryingAFailedStartStartsAgain', async () => {
  const { session, loads } = await failedStart();

  session.retry();
  await settle();

  expect(loads).toHaveLength(1);
});

test('aBusyRepositoryStillStartsOnTheLastTwelveMonthsWithoutANotice', async () => {
  const { session, load } = await loaded(5000);

  expect(load(0).query.since).toBe('2025-12-01');
  expect(session.getState()).not.toHaveProperty('notice');
});

test('subscribersHearOfEveryChangeUntilTheyUnsubscribe', async () => {
  const { session } = await loaded();
  const listener = vi.fn();
  const unsubscribe = session.subscribe(listener);

  session.cancel();
  unsubscribe();
  session.retry();

  // eslint-disable-next-line no-restricted-properties -- the notification is the observable result
  expect(listener).toHaveBeenCalledTimes(1);
});
