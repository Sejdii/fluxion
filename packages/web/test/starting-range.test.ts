import type { Dashboard } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession, type DashboardSource } from '../src/load-session.js';
import type { Query } from '../src/query.js';
import { memoryStorage } from './memory-storage.js';

const utcSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
const settle = () => new Promise((resolve) => setImmediate(resolve));

const warsawSchedule = { ...utcSchedule, timeZone: 'Europe/Warsaw' };
const lateInTheMonth = new Date('2026-11-30T23:30:00Z');

async function startedLate({ server = null as string | null, stored = {} as Record<string, string> } = {}) {
  const loads: Query[] = [];
  const source: DashboardSource = {
    repositories: async () => [{ path: 'app', name: 'acme/app', host: 'github.com' }],
    groups: async () => [{ id: 'pr', label: 'Pull requests', description: 'PRs', available: true }],
    timeZone: async () => server,
    sprint: async () => null,
    saveSprint: () => Promise.reject(new Error('not used')),
    count: async () => 5000,
    gitDashboard: () => Promise.reject(new Error('not used')),
    dashboard: (query) => (loads.push(query), new Promise<Dashboard>(() => undefined)),
    localCache: () => new Promise(() => undefined),
    turnAutoSave: () => new Promise(() => undefined),
    saveRange: () => new Promise(() => undefined),
    storage: () => new Promise(() => undefined),
    deleteRepository: () => new Promise(() => undefined),
    deleteAll: () => new Promise(() => undefined),
  };
  const session = createLoadSession({ source, storage: memoryStorage(stored), today: () => lateInTheMonth });
  session.start();
  await settle();
  return { session, first: loads[0] as Query };
}

test('theStartingRangeEndsOnTodayInTheStoredScheduleTimeZone', async () => {
  const { first } = await startedLate({
    server: 'UTC',
    stored: { 'fluxion.workSchedule': JSON.stringify(warsawSchedule) },
  });

  expect(first.until).toBe('2026-12-01');
});

test('theStartingRangeEndsOnTodayInTheServerScheduleTimeZone', async () => {
  const { first } = await startedLate({ server: 'Europe/Warsaw' });

  expect(first).toMatchObject({ since: '2026-01-01', until: '2026-12-01' });
});

test('theStartingRangeEndsOnTheUtcDateWithoutAnySchedule', async () => {
  const { first } = await startedLate();

  expect(first).toMatchObject({ since: '2025-12-01', until: '2026-11-30' });
});

test('aStoredTurnedOffScheduleOverridesTheServerTimeZone', async () => {
  const { first } = await startedLate({ server: 'Europe/Warsaw', stored: { 'fluxion.workSchedule': 'null' } });

  expect(first.until).toBe('2026-11-30');
});

test('aStoredScheduleWithAnUnknownTimeZoneStartsOnTheUtcDate', async () => {
  const { first } = await startedLate({
    stored: { 'fluxion.workSchedule': JSON.stringify({ ...utcSchedule, timeZone: 'Nowhere/Town' }) },
  });

  expect(first.until).toBe('2026-11-30');
});

test('theServerTimeZoneIsKeptForTheControls', async () => {
  const { session } = await startedLate({ server: 'Europe/Warsaw' });

  expect(session.getState().serverTimeZone).toBe('Europe/Warsaw');
});
