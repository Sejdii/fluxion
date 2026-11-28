import { expect, test } from 'vitest';
import { areSettingsValid, loadSettings, rememberSettings, type DashboardSettings } from '../src/dashboard-settings.js';
import { queryString, type Query } from '../src/query.js';
import { memoryStorage } from './memory-storage.js';

const schedule = { days: ['mon' as const, 'fri' as const], start: '08:00', end: '16:30', timeZone: 'UTC' };
const query: Query = { repos: ['app'], since: '2026-01-01', until: '2026-02-01', period: 'monthly' };

test.each<DashboardSettings>([{ workSchedule: schedule }, { workSchedule: null }, { compare: 'never' }, { largeLoadThreshold: 1500 }])('aRememberedSettingComesBack%#', (settings) => {
  const storage = memoryStorage();

  rememberSettings(storage, settings);

  expect(loadSettings(storage)).toEqual(settings);
});

test('rememberingKeepsTheSettingsThatWereNotChosenThisTime', () => {
  const storage = memoryStorage();
  rememberSettings(storage, { compare: 'never' });

  rememberSettings(storage, { largeLoadThreshold: 1500 });

  expect(loadSettings(storage)).toEqual({ compare: 'never', largeLoadThreshold: 1500 });
});

test('settingsRememberedByEarlierVersionsAreStillRead', () => {
  const storage = memoryStorage({ 'fluxion.workSchedule': 'null', 'fluxion.compare': 'always', 'fluxion.largeLoadThreshold': '700' });

  expect(loadSettings(storage)).toEqual({ workSchedule: null, compare: 'always', largeLoadThreshold: 700 });
});

test.each([
  ['fluxion.workSchedule', 'not json'],
  ['fluxion.workSchedule', '{"days":[]}'],
  ['fluxion.workSchedule', JSON.stringify({ ...schedule, end: '07:00' })],
  ['fluxion.compare', 'sometimes'],
  ['fluxion.largeLoadThreshold', ''],
  ['fluxion.largeLoadThreshold', '0'],
  ['fluxion.largeLoadThreshold', '-5'],
  ['fluxion.largeLoadThreshold', '2.5'],
  ['fluxion.largeLoadThreshold', 'many'],
])('anUnusableStoredValueMeansNoChoice%#', (key, stored) => {
  expect(loadSettings(memoryStorage({ [key]: stored }))).toEqual({});
});

test('unavailableStorageMeansNoChoice', () => {
  expect(loadSettings(undefined)).toEqual({});
});

test('storageThatRefusesAccessMeansNoChoiceAndNoFailure', () => {
  const refuse = (): never => {
    throw new Error('denied');
  };
  const storage = { getItem: refuse, setItem: refuse };

  rememberSettings(storage, { compare: 'never' });

  expect(loadSettings(storage)).toEqual({});
});

test.each<DashboardSettings>([{}, { workSchedule: null }, { workSchedule: schedule, compare: 'auto', largeLoadThreshold: 1 }])('usableSettingsAreValid%#', (settings) => {
  expect(areSettingsValid(settings)).toBe(true);
});

test.each<DashboardSettings>([{ workSchedule: { ...schedule, days: [] } }, { workSchedule: { ...schedule, start: '' } }, { workSchedule: { ...schedule, end: '08:00' } }, { largeLoadThreshold: 0 }, { largeLoadThreshold: Number.NaN }])('unusableSettingsAreInvalid%#', (settings) => {
  expect(areSettingsValid(settings)).toBe(false);
});

test('queryStringCarriesTheSchedule', () => {
  const params = new URLSearchParams(queryString({ ...query, workSchedule: schedule }, false));

  expect([params.get('workDays'), params.get('workHours'), params.get('timezone'), params.get('workSchedule')]).toEqual(['mon,fri', '08:00-16:30', 'UTC', null]);
});

test('queryStringAsksForNoScheduleWhenDisabled', () => {
  expect(new URLSearchParams(queryString({ ...query, workSchedule: null }, false)).get('workSchedule')).toBe('off');
});

test('queryStringLeavesAnUnchosenScheduleToTheServer', () => {
  expect(queryString(query, false)).not.toContain('work');
});
