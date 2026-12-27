import { expect, test } from 'vitest';
import type { Dashboard } from '../../src/domain/index.js';
import type { WorkSchedule } from '../../../insight/src/domain/index.js';
import { dashboardOver, world } from './dashboard-world.js';

const april = { since: '2026-04-01', until: '2026-04-30' };
const atStart: WorkSchedule = { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'Europe/Warsaw' };
const requested: WorkSchedule = { days: ['tue'], start: '08:00', end: '16:00', timeZone: 'UTC' };

async function scheduleOf(workSchedule?: WorkSchedule | null) {
  const { ports } = world({ workSchedule: atStart });
  const query = { period: 'monthly', ...april, ...(workSchedule === undefined ? {} : { workSchedule }) };
  return ((await dashboardOver(ports).read('pr', query)) as Dashboard).workSchedule;
}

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
  expect(dashboardOver(world({ workSchedule: atStart }).ports).timeZone).toBe('Europe/Warsaw');
});

test('withNoStartingValuesThereIsNoStartingTimeZone', () => {
  const { ports } = world();
  delete ports.start;

  expect(dashboardOver(ports).timeZone).toBeNull();
});
