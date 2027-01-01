import { expect, test } from 'vitest';
import {
  loadSettings,
  rememberSettings,
  defaultSchedule,
  withHoliday,
  withHolidayCountry,
  withoutHoliday,
  withServerSettings,
  type DashboardSettings,
} from '#src/dashboard-settings.ts';
import { queryKey, queryString, type GroupQuery } from '#src/query.ts';
import { memoryStorage } from '#test/memory-storage.ts';

const schedule = { days: ['mon' as const, 'fri' as const], start: '08:00', end: '16:30', timeZone: 'UTC' };
const query: GroupQuery = { repos: ['app'], since: '2026-01-01', until: '2026-02-01', period: 'monthly' };

test.each<DashboardSettings>([
  { workSchedule: schedule },
  { workSchedule: { ...schedule, outsideHours: true } },
  { workSchedule: 'off' },
])('aRememberedSettingComesBack%#', (settings) => {
  const storage = memoryStorage();

  rememberSettings(storage, settings);

  expect(loadSettings(storage)).toEqual(settings);
});

test('workingTimeSwitchedOffIsStoredInTheFormerFormat', () => {
  const storage = memoryStorage();

  rememberSettings(storage, { workSchedule: 'off' });

  expect(storage.getItem('fluxion.workSchedule')).toBe('null');
});

test('theFormerComparisonSettingsAreIgnoredWhenRead', () => {
  const storage = memoryStorage({
    'fluxion.workSchedule': 'null',
    'fluxion.compare': 'always',
    'fluxion.largeLoadThreshold': '700',
  });

  expect(loadSettings(storage)).toEqual({ workSchedule: 'off' });
});

test.each([
  ['fluxion.workSchedule', 'not json'],
  ['fluxion.workSchedule', '{"days":[]}'],
  ['fluxion.workSchedule', JSON.stringify({ ...schedule, end: '07:00' })],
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

  rememberSettings(storage, { workSchedule: 'off' });

  expect(loadSettings(storage)).toEqual({});
});

test('queryStringCarriesTheSchedule', () => {
  const params = new URLSearchParams(queryString({ ...query, workSchedule: schedule }, false));

  expect([params.get('workDays'), params.get('workHours'), params.get('timezone'), params.get('workSchedule')]).toEqual(
    ['mon,fri', '08:00-16:30', 'UTC', null],
  );
});

test('queryStringCarriesOutsideHoursOnlyWhenChosen', () => {
  const sent = (workSchedule: typeof schedule & { outsideHours?: true }) =>
    new URLSearchParams(queryString({ ...query, workSchedule }, false)).get('outsideWorkHours');

  expect([sent(schedule), sent({ ...schedule, outsideHours: true })]).toEqual([null, 'true']);
});

test('countingOutsideHoursChangesTheQueryKey', () => {
  const during = queryKey({ ...query, workSchedule: schedule });

  expect(queryKey({ ...query, workSchedule: { ...schedule, outsideHours: true } })).not.toBe(during);
});

test('queryStringAsksForNoScheduleWhenDisabled', () => {
  expect(new URLSearchParams(queryString({ ...query, workSchedule: 'off' }, false)).get('workSchedule')).toBe('off');
});

test('queryStringLeavesAnUnchosenScheduleToTheServer', () => {
  expect(queryString(query, false)).not.toContain('work');
});

const withHolidays = { ...schedule, holidays: ['2026-12-24', '2027-05-02'] };

test('aRememberedScheduleKeepsItsHolidays', () => {
  const storage = memoryStorage();

  rememberSettings(storage, { workSchedule: withHolidays });

  expect(loadSettings(storage)).toEqual({ workSchedule: withHolidays });
});

test.each(['soon', '2026-02-30', '2026-13-01'])('aStoredScheduleWithTheHoliday%sMeansNoChoice', (holiday) => {
  const stored = JSON.stringify({ ...schedule, holidays: [holiday] });

  expect(loadSettings(memoryStorage({ 'fluxion.workSchedule': stored }))).toEqual({});
});

test('queryStringCarriesTheHolidays', () => {
  const params = new URLSearchParams(queryString({ ...query, workSchedule: withHolidays }, false));

  expect(params.get('holidays')).toBe('2026-12-24,2027-05-02');
});

test('holidaysChangeTheQuery', () => {
  expect(queryKey({ ...query, workSchedule: withHolidays })).not.toBe(queryKey({ ...query, workSchedule: schedule }));
});

test('theHolidaysTheDashboardStartedWithStayInTheAppliedQuery', () => {
  const settings = withServerSettings({}, { workSchedule: withHolidays });

  const params = new URLSearchParams(queryString({ ...query, ...settings }, false));

  expect(params.get('holidays')).toBe('2026-12-24,2027-05-02');
});

test('addedHolidaysAreKeptInDateOrder', () => {
  expect(withHoliday(withHolidays, '2027-01-01').holidays).toEqual(['2026-12-24', '2027-01-01', '2027-05-02']);
});

test('aHolidayIsListedOnce', () => {
  expect(withHoliday(withHolidays, '2026-12-24')).toEqual(withHolidays);
});

test.each(['', '2026-02-30', '202600-01-01'])('theHoliday"%s"IsNotAdded', (date) => {
  expect(withHoliday(schedule, date)).toBe(schedule);
});

test('aHolidayIsRemoved', () => {
  expect(withoutHoliday(withHolidays, '2026-12-24').holidays).toEqual(['2027-05-02']);
});

test('removingTheLastHolidayLeavesAScheduleWithoutHolidays', () => {
  expect(withoutHoliday({ ...schedule, holidays: ['2026-12-24'] }, '2026-12-24')).toStrictEqual(schedule);
});

test('aScheduleRememberedWithoutHolidaysStillLoads', () => {
  const stored = JSON.stringify(schedule);

  expect(loadSettings(memoryStorage({ 'fluxion.workSchedule': stored }))).toEqual({ workSchedule: schedule });
});

const inBavaria = { ...schedule, holidayCountry: 'DE-BY' };

test('theHolidayCountryTheDashboardStartedWithStaysInTheAppliedQuery', () => {
  const settings = withServerSettings({}, { workSchedule: inBavaria });

  const params = new URLSearchParams(queryString({ ...query, ...settings }, false));

  expect(params.get('holidayCountry')).toBe('DE-BY');
});

test('aRememberedScheduleKeepsItsHolidayCountry', () => {
  const storage = memoryStorage();

  rememberSettings(storage, { workSchedule: inBavaria });

  expect(loadSettings(storage)).toEqual({ workSchedule: inBavaria });
});

test('theHolidayCountryChangesTheQuery', () => {
  expect(queryKey({ ...query, workSchedule: inBavaria })).not.toBe(queryKey({ ...query, workSchedule: schedule }));
});

test('aStoredScheduleWithAnUnreadableHolidayCountryMeansNoChoice', () => {
  const stored = JSON.stringify({ ...schedule, holidayCountry: 7 });

  expect(loadSettings(memoryStorage({ 'fluxion.workSchedule': stored }))).toEqual({});
});

test('pickingACountryDropsTheRegionOfThePreviousOne', () => {
  const schedule = { ...defaultSchedule(), holidayCountry: 'DE-BY' };
  expect(withHolidayCountry(schedule, 'AT').holidayCountry).toBe('AT');
});

test('pickingNoCountryRemovesTheSetting', () => {
  const schedule = { ...defaultSchedule(), holidayCountry: 'DE' };
  expect(withHolidayCountry(schedule, '')).toEqual(defaultSchedule());
});
