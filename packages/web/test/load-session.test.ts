import type { Dashboard } from '@fluxion/pull-requests';
import type { DashboardProgress } from '@fluxion/insight';
import { expect, test, vi } from 'vitest';
import { loadSettings } from '#src/dashboard-settings.ts';
import { createLoadSession } from '#src/load-session.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import type { GroupQuery, Query } from '#src/query.ts';
import { memoryStorage } from '#test/memory-storage.ts';
import { aDashboard } from '#test/builders/dashboard.ts';
import { pullRequestsOver } from '#test/builders/products.ts';

const today = new Date('2026-11-22T15:00:00Z');
const serverSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
const tuesdays = { ...serverSchedule, days: ['tue' as const] };

interface Pending {
  query: GroupQuery;
  refresh: boolean;
  signal: AbortSignal | undefined;
  progress(progress: DashboardProgress): void;
  resolve(dashboard?: Partial<Dashboard>): void;
  reject(error: Error): void;
}

function pendingSource(count = 5) {
  const loads: Pending[] = [];
  const source = fakeSource({
    result: byGroup({
      pr: (query, refresh, { signal, onProgress } = {}) =>
        new Promise((resolve, reject) => {
          loads.push({
            query,
            refresh,
            signal,
            progress: (progress) => onProgress?.(progress),
            resolve: (dashboard) => resolve(aDashboard(dashboard)),
            reject,
          });
        }),
    }),
  });
  const { products } = pullRequestsOver({ count: async () => count });
  return { source, products, loads };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function started(count?: number, storage = memoryStorage()) {
  const { source, products, loads } = pendingSource(count);
  const session = createLoadSession({ source, products, storage, today: () => today });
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

  expect(load(0).query).toEqual({
    repos: ['app'],
    since: '2025-12-01',
    until: '2026-11-22',
    period: 'monthly',
    onlyAuthor: false,
    includeAgents: false,
  });
});

test('aStartingLoadShowsTheCountOfItsPullRequests', async () => {
  const { session } = await started();

  expect(session.getState()).toMatchObject({ loading: true, loadingCount: 5 });
});

test('startingAppliesTheRememberedSettings', async () => {
  const { load } = await started(5, memoryStorage({ 'fluxion.workSchedule': JSON.stringify(tuesdays) }));

  expect(load(0).query).toMatchObject({ since: '2025-12-01', workSchedule: tuesdays });
});

test('startingIgnoresTheFormerComparisonSettings', async () => {
  const { load } = await started(5, memoryStorage({ 'fluxion.compare': 'never', 'fluxion.largeLoadThreshold': '4' }));

  expect(load(0).query).toEqual({
    repos: ['app'],
    since: '2025-12-01',
    until: '2026-11-22',
    period: 'monthly',
    onlyAuthor: false,
    includeAgents: false,
  });
});

test('aFinishedLoadShowsTheDashboardWithTheScheduleTheServerUsed', async () => {
  const { session } = await loaded();

  expect(session.getState()).toMatchObject({
    loading: false,
    error: null,
    results: { pr: { workSchedule: serverSchedule } },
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
  context.session.apply(changedQuery(context.session, { workSchedule: 'off' }));
  context.session.apply(changedQuery(context.session, { workSchedule: tuesdays }));
  context.load(2).resolve({ repositories: ['newer'] });
  await settle();
  return context;
}

test('aSupersededLoadIsNotShown', async () => {
  const { session, load } = await superseded();

  load(1).resolve({ repositories: ['older'] });
  load(1).progress({ fetchedMonths: 1, totalMonths: 12 });
  await settle();

  expect(session.getState()).toMatchObject({ results: { pr: { repositories: ['newer'] } }, progress: null });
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
  expect(session.getState()).toMatchObject({ loading: false, cancelled: true, error: null });
  expect(session.getState().results).toEqual({});
});

test('cancellingBeforeTheRepositoriesArriveStartsNoLoad', async () => {
  const { source, loads } = pendingSource();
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
  const { source, loads } = pendingSource();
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
