import { calendarOf } from '#test/domain/calendar-of.ts';
import type { PeriodRequest, WorkSchedule } from '#src/domain/index.ts';
import { expect, test } from 'vitest';
import {
  DataError,
  NoSprintError,
  ReversedRangeError,
  UsageError,
  isValidSprint,
  overlapOf,
  resolvePeriods,
  resolveRange,
} from '#src/domain/index.ts';

const NOW = new Date('2026-05-20T10:00:00Z');
const SPRINT = { start: '2026-05-04', end: '2026-05-15' };

function periodsOf(
  request: Omit<PeriodRequest, 'calendar'> & { workSchedule?: WorkSchedule },
  now: Date,
  capDayPeriod: boolean,
) {
  return resolvePeriods({ ...request, calendar: calendarOf(request.workSchedule) }, now, capDayPeriod);
}

test.each([
  ['daily', '2026-04-21'],
  ['weekly', '2026-02-20'],
  ['monthly', '2025-06-01'],
  ['yearly', '2023-01-01'],
  ['overall', '2008-01-01'],
])('the%sPeriodHasItsOwnDefaultRange', (period, since) => {
  expect(periodsOf({ period }, NOW, false).range).toEqual({ since, until: '2026-05-20' });
});

test('theSprintPeriodStartsTwelveSprintsBack', () => {
  const { range } = periodsOf({ period: 'sprint', sprint: SPRINT }, NOW, false);

  expect(range.since).toBe('2025-12-15');
});

test('theSprintPeriodWithoutASprintIsRefused', () => {
  expect(() => periodsOf({ period: 'sprint' }, NOW, false)).toThrow(new NoSprintError());
});

test('anUnknownPeriodIsAUsageError', () => {
  expect(() => periodsOf({ period: 'hourly' }, NOW, false)).toThrow(UsageError);
});

test('anImpossibleDateIsAUsageError', () => {
  expect(() => resolveRange('weekly', '2026-02-30', undefined, '2026-05-20')).toThrow(
    new UsageError('Invalid date "2026-02-30". Use YYYY-MM-DD'),
  );
});

test('aFirstDayAfterTheLastDayIsRefused', () => {
  expect(() => resolveRange('weekly', '2026-05-02', '2026-05-01', '2026-05-20')).toThrow(
    new ReversedRangeError('2026-05-02', '2026-05-01'),
  );
});

test('theCappedDayPeriodRefusesMoreThanAYear', () => {
  const request = { period: 'daily', since: '2025-01-01', until: '2026-05-20' };

  expect(() => periodsOf(request, NOW, true)).toThrow(UsageError);
});

test('theDayPeriodNeedsAWorkingDay', () => {
  const workSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
  const request = { period: 'daily', since: '2026-05-16', until: '2026-05-17', workSchedule };

  expect(() => periodsOf(request, NOW, false)).toThrow(UsageError);
});

test.each([
  ['yearly', '2026-01-01', 'weekly'],
  ['monthly', '2026-03-01', 'weekly'],
  ['weekly', '2026-05-18', 'daily'],
])('aFitted%sPeriodStepsDownUntilATrendFits', (period, since, fitted) => {
  const { bucketing } = periodsOf({ period, since, fitPeriod: true }, NOW, false);

  expect(bucketing.period).toBe(fitted);
});

test.each([
  [{}, { since: '2026-05-01', until: '2026-05-31' }],
  [{ since: '2026-05-10' }, { since: '2026-05-10', until: '2026-05-31' }],
  [{ until: '2026-05-10' }, { since: '2026-05-01', until: '2026-05-10' }],
  [{ since: '2026-06-01' }, undefined],
])('theOverlapWithTheWindow%o', (window, overlap) => {
  expect(overlapOf({ since: '2026-05-01', until: '2026-05-31' }, window)).toEqual(overlap);
});

test.each([
  [SPRINT, true],
  [{ start: '2026-05-15', end: '2026-05-04' }, false],
  [{ start: '2026-05-04' }, false],
  [null, false],
])('%oIsOrIsNotASprint', (value, valid) => {
  expect(isValidSprint(value)).toBe(valid);
});

test('aFittedPeriodIsKeptWhenTheFinerOneHasNoWorkingDay', () => {
  const workSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };
  const request = { period: 'weekly', since: '2026-05-16', until: '2026-05-17', workSchedule, fitPeriod: true };

  expect(periodsOf(request, NOW, false).bucketing.period).toBe('weekly');
});

test('aDataErrorIsNamed', () => {
  expect(new DataError('broken')).toMatchObject({ name: 'DataError', message: 'broken' });
});
