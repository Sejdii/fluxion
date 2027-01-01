import { calendarOf } from '#test/domain/calendar-of.ts';
import { expect, test } from 'vitest';
import {
  UsageError,
  calendarDateOf,
  clockAt,
  instantsCovering,
  parseWorkSchedule,
  utcDatesCovering,
  workingHoursBetween,
  MONDAY_FIRST,
  weekdaysOf,
} from '#src/domain/index.ts';

const WARSAW = parseWorkSchedule({ timeZone: 'Europe/Warsaw' });

test('theDefaultScheduleIsMondayToFridayNineToFive', () => {
  expect(WARSAW).toEqual({
    days: ['mon', 'tue', 'wed', 'thu', 'fri'],
    start: '09:00',
    end: '17:00',
    timeZone: 'Europe/Warsaw',
  });
});

test('aDayRangeCanWrapAroundTheWeek', () => {
  expect(parseWorkSchedule({ days: 'sat-mon,wed' }).days).toEqual(['mon', 'wed', 'sat', 'sun']);
});

test.each([
  ['an unknown weekday', { days: 'funday' }],
  ['a range of three days', { days: 'mon-tue-wed' }],
  ['no days', { days: ' ' }],
  ['one hour bound', { hours: '09:00' }],
  ['a malformed time', { hours: '9-17:00' }],
  ['hours that end before they start', { hours: '17:00-09:00' }],
  ['an unknown time zone', { timeZone: 'Mars/Olympus' }],
])('aScheduleWith%sIsAUsageError', (_name, input) => {
  expect(() => parseWorkSchedule(input)).toThrow(UsageError);
});

test('aWorkingDayLastsTheWorkingHours', () => {
  expect([calendarOf(WARSAW).dayHours, calendarOf().dayHours]).toEqual([8, 24]);
});

test('onlyWorkingTimeIsCounted', () => {
  expect(workingHoursBetween(calendarOf(WARSAW), '2026-05-15T13:00:00Z', '2026-05-18T08:00:00Z')).toBe(3);
});

test('noTimeIsCountedBackwards', () => {
  expect(workingHoursBetween(calendarOf(WARSAW), '2026-05-18T08:00:00Z', '2026-05-15T13:00:00Z')).toBe(0);
});

test('theCalendarDateAndClockAreReadInTheTimeZone', () => {
  const instant = '2026-05-17T23:30:00Z';

  expect(calendarDateOf(instant, 'Europe/Warsaw')).toBe('2026-05-18');
  expect(clockAt(Date.parse(instant), 'Europe/Warsaw')).toEqual({
    date: { year: 2026, month: 5, day: 18 },
    minuteOfDay: 90,
  });
});

test('theInstantsCoveringADateRangeFollowTheTimeZone', () => {
  const range = { since: '2026-05-18', until: '2026-05-18' };

  expect(instantsCovering(range, 'Europe/Warsaw')).toEqual({
    first: '2026-05-17T22:00:00Z',
    last: '2026-05-18T21:59:59Z',
  });
  expect(utcDatesCovering(range, 'Europe/Warsaw')).toEqual({ since: '2026-05-17', until: '2026-05-18' });
});

test('aWorkingHourSkippedByAClockChangeIsNotCounted', () => {
  const nights = parseWorkSchedule({ days: 'sun', hours: '02:30-04:00', timeZone: 'Europe/Warsaw' });

  expect(workingHoursBetween(calendarOf(nights), '2026-03-29T00:00:00Z', '2026-03-29T12:00:00Z')).toBe(1);
});

test('theSameSpanIsCountedTheSameASecondTime', () => {
  const hours = () => workingHoursBetween(calendarOf(WARSAW), '2026-06-01T07:00:00Z', '2026-06-01T09:00:00Z');

  expect([hours(), hours()]).toEqual([2, 2]);
});

test('holidaysAreReadAsGiven', () => {
  expect(parseWorkSchedule({ holidays: '2027-05-02, 2026-12-24', timeZone: 'UTC' }).holidays).toEqual([
    '2027-05-02',
    '2026-12-24',
  ]);
});

test.each(['', '2026-12-24,', '24.12.2026', '2026-02-30'])('theHolidays"%s"AreAUsageError', (holidays) => {
  expect(() => parseWorkSchedule({ holidays })).toThrow(UsageError);
});

test('withOutsideHoursEveryWeekdayIsListed', () => {
  expect(weekdaysOf(parseWorkSchedule({ outsideHours: true }))).toEqual(MONDAY_FIRST);
});
