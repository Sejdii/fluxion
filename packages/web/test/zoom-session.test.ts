import type { Dashboard, GitDashboard, LocalCacheCoverage } from '@fluxion/core';
import { expect, test } from 'vitest';
import type { LoadSession } from '../src/dashboard-state.js';
import { createLoadSession } from '../src/load-session.js';
import type { Query } from '../src/query.js';
import { fakeSource } from './fake-source.js';
import { memoryStorage } from './memory-storage.js';

const today = new Date('2026-11-22T15:00:00Z');
const spring = { since: '2026-03-01', until: '2026-04-30' };
const march = { since: '2026-03-02', until: '2026-03-15' };
const tuesdays = { days: ['tue' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
const startingView = { since: '2025-12-01', until: '2026-11-22', period: 'monthly' };

const settle = () => new Promise((resolve) => setImmediate(resolve));

function answerTo({ period, fitPeriod }: Query) {
  return { period: fitPeriod ? ('weekly' as const) : period };
}

async function started(failing: (query: Query) => boolean = () => false, group = 'pr') {
  const loads: Query[] = [];
  const answer = async <Answer>(query: Query): Promise<Answer> => {
    loads.push(query);
    if (failing(query)) throw new Error('No connection');
    return answerTo(query) as Answer;
  };
  const source = fakeSource({
    groups: async () => [{ id: group, label: group, description: group, chartCount: 1, available: true }],
    dashboard: (query) => answer<Dashboard>(query),
    gitDashboard: (query) => answer<GitDashboard>(query),
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return { session, loads };
}

async function after(session: LoadSession, action: (session: LoadSession) => void) {
  action(session);
  await settle();
  return session.getState();
}

function applied(session: LoadSession, change: Partial<Query>): void {
  session.apply({ ...(session.getState().query as Query), ...change });
}

async function zoomed(...ranges: { since: string; until: string }[]) {
  const context = await started();
  for (const range of ranges) await after(context.session, (session) => session.zoom(range));
  return context;
}

test.each(['pr', 'git'])('aZoomOn_%s_AdoptsThePeriodThatWasUsed', async (group) => {
  const { session } = await started(undefined, group);

  const state = await after(session, (current) => current.zoom(spring));

  expect(state.query).toMatchObject({ ...spring, period: 'weekly' });
  expect(state.query?.fitPeriod).toBeUndefined();
});

test('zoomingOutRestoresTheRangeAndPeriodEvenAfterThePeriodWasChanged', async () => {
  const { session } = await zoomed(spring);
  await after(session, (current) => applied(current, { period: 'daily' }));

  const state = await after(session, (current) => current.zoomOut());

  expect(state.query).toMatchObject(startingView);
  expect(state.zoomHistory).toEqual([]);
});

test('eachZoomOutUndoesOneZoom', async () => {
  const { session } = await zoomed(spring, march);

  const state = await after(session, (current) => current.zoomOut());

  expect(state.query).toMatchObject({ ...spring, period: 'weekly' });
  expect(state.zoomHistory).toHaveLength(1);
});

test('zoomingOutKeepsTheWorkScheduleChosenSinceTheZoom', async () => {
  const { session } = await zoomed(spring);
  await after(session, (current) => applied(current, { workSchedule: tuesdays }));

  const state = await after(session, (current) => current.zoomOut());

  expect(state.query).toMatchObject({ ...startingView, workSchedule: tuesdays });
});

test('choosingTheYearPeriodKeepsTheZoomHistory', async () => {
  const { session } = await zoomed(spring);

  const state = await after(session, (current) =>
    applied(current, { period: 'yearly', since: '2026-01-01', until: '2026-11-22' }),
  );

  expect(state.zoomHistory).toHaveLength(1);
});

test.each<[string, Partial<Query>]>([
  ['range', { since: '2026-01-01' }],
  ['repositories', { repos: ['lib'] }],
])('applyingDifferent_%s_ClearsTheZoomHistory', async (_name, change) => {
  const { session } = await zoomed(spring);

  const state = await after(session, (current) => applied(current, change));

  expect(state.zoomHistory).toEqual([]);
});

test('aZoomThatChangesNeitherRangeNorPeriodLeavesNothingToUndo', async () => {
  const { session } = await zoomed(spring);

  const state = await after(session, (current) => current.zoom(spring));

  expect(state.zoomHistory).toHaveLength(1);
});

test('zoomingOutIsPossibleAfterAFailedLoad', async () => {
  const { session } = await started((query) => query.since === spring.since);
  await after(session, (current) => current.zoom(spring));

  const state = await after(session, (current) => current.zoomOut());

  expect(state).toMatchObject({ error: null, query: startingView });
});

test('aChangedWorkScheduleAfterAFailedZoomStillFitsThePeriod', async () => {
  let online = false;
  const { session } = await started((query) => query.since === spring.since && !online);
  await after(session, (current) => current.zoom(spring));
  online = true;

  const state = await after(session, (current) => applied(current, { workSchedule: tuesdays }));

  expect(state.query).toMatchObject({ ...spring, period: 'weekly' });
});

test('aRepeatedZoomShowsTheLocalCacheAsItIsNow', async () => {
  let savedMonths = 0;
  const source = fakeSource({
    dashboard: async (query) => ({ ...answerTo(query), localCache: { savedMonths } }) as unknown as Dashboard,
    saveRange: async () => {
      savedMonths = 2;
      return { savedMonths } as unknown as LocalCacheCoverage;
    },
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  await after(session, (current) => current.zoom(spring));
  await after(session, (current) => current.saveRange());
  await after(session, (current) => current.zoomOut());

  const state = await after(session, (current) => current.zoom(spring));

  expect(state.dashboard?.localCache).toEqual({ savedMonths: 2 });
});

test('aZoomIsIgnoredWhileLoading', async () => {
  const { session } = await started();
  session.refresh();

  session.zoom(spring);

  expect(session.getState().zoomHistory).toEqual([]);
});
