import type { Dashboard, ShownSprint } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession, type DashboardSource } from '../src/load-session.js';
import type { Query } from '../src/query.js';
import { memoryStorage } from './memory-storage.js';

const today = new Date('2026-05-20T15:00:00Z');
const shown: ShownSprint = {
  sprint: { start: '2026-05-04', end: '2026-05-15' },
  current: { since: '2026-05-18', until: '2026-05-31' },
  days: 14,
};
const unusedSource = {
  localCache: async () => ({ autoSave: false, bytes: 0 }),
  turnAutoSave: () => Promise.reject(new Error('not used')),
  saveRange: () => Promise.reject(new Error('not used')),
  storage: () => Promise.reject(new Error('not used')),
  deleteRepository: () => Promise.reject(new Error('not used')),
  deleteAll: () => Promise.reject(new Error('not used')),
};
const settle = () => new Promise((resolve) => setImmediate(resolve));

function world(initial: ShownSprint | null, timeZone: string | null) {
  let sprint = initial;
  const loaded: string[] = [];
  const asked: (string | undefined)[] = [];
  const source: DashboardSource = {
    ...unusedSource,
    repositories: async () => [{ path: 'app', name: 'acme/app', host: 'github.com' }],
    count: async () => 5,
    groups: async () => [{ id: 'pr', label: 'Pull requests', description: 'PRs', available: true }],
    timeZone: async () => timeZone,
    gitDashboard: () => Promise.reject(new Error('not used')),
    sprint: async (zone) => {
      asked.push(zone);
      return sprint;
    },
    saveSprint: async (start, end) => {
      if (end < start) throw new Error('The sprint end is before its start');
      sprint = { ...shown, sprint: { start, end } };
      return sprint;
    },
    dashboard: async (query) => {
      loaded.push(query.period);
      return { period: query.period, metrics: [] } as unknown as Dashboard;
    },
  };
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  return { session, loaded, asked };
}

async function started(initial: ShownSprint | null = null, timeZone: string | null = null) {
  const context = world(initial, timeZone);
  context.session.start();
  await settle();
  return context;
}

function appliedQuery(session: ReturnType<typeof world>['session']): Query {
  const { query } = session.getState();
  if (!query) throw new Error('not started');
  return query;
}

async function choose(session: ReturnType<typeof world>['session'], period: Query['period'] = 'sprint') {
  session.apply({ ...appliedQuery(session), period });
  await settle();
}

test('choosingSprintWithNoSprintSetLoadsNoDataAndAsksForTheDates', async () => {
  const { session, loaded } = await started();
  loaded.length = 0;

  await choose(session);

  expect({ loaded, state: session.getState() }).toMatchObject({
    loaded: [],
    state: { loading: false, error: null, dashboard: null, sprint: null, query: { period: 'sprint' } },
  });
});

test('choosingSprintWithASprintSetLoadsTheDashboardPerSprintAndKeepsTheSpan', async () => {
  const { session, loaded } = await started(shown);
  loaded.length = 0;

  await choose(session);

  expect({ loaded, state: session.getState() }).toMatchObject({
    loaded: ['sprint'],
    state: { loading: false, sprint: shown, dashboard: { period: 'sprint' } },
  });
});

test('theSprintIsReadInTheTimeZoneOfTheServer', async () => {
  const { session, asked } = await started(shown, 'Europe/Warsaw');

  await choose(session);

  expect(asked).toEqual(['Europe/Warsaw']);
});

test('savingTheSprintLoadsTheChartsAgainWithoutARestart', async () => {
  const { session, loaded } = await started();
  await choose(session);
  loaded.length = 0;

  session.saveSprint('2026-05-04', '2026-05-15');
  await settle();

  expect({ loaded, state: session.getState() }).toMatchObject({
    loaded: ['sprint'],
    state: { loading: false, sprintError: null, sprint: { sprint: shown.sprint }, dashboard: { period: 'sprint' } },
  });
});

test('editingTheSprintLoadsAgainEvenForTheRangeLoadedBefore', async () => {
  const { session, loaded } = await started(shown);
  await choose(session);
  loaded.length = 0;

  session.saveSprint('2026-05-11', '2026-05-17');
  await settle();

  expect({ loaded, sprint: session.getState().sprint?.sprint }).toEqual({
    loaded: ['sprint'],
    sprint: { start: '2026-05-11', end: '2026-05-17' },
  });
});

test('aRejectedSprintShowsTheErrorAndLoadsNothing', async () => {
  const { session, loaded } = await started(shown);
  await choose(session);
  loaded.length = 0;

  session.saveSprint('2026-05-15', '2026-05-04');
  await settle();

  expect({ loaded, state: session.getState() }).toMatchObject({
    loaded: [],
    state: { sprintError: 'The sprint end is before its start', sprint: shown },
  });
});

test('otherPeriodsNeverAskForTheSprint', async () => {
  const { session, asked } = await started(shown);

  await choose(session, 'weekly');

  expect(asked).toEqual([]);
});
