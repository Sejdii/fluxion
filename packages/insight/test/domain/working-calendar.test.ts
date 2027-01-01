import { calendarOf } from '#test/domain/calendar-of.ts';
import { expect, test } from 'vitest';
import { parseWorkSchedule } from '#src/domain/index.ts';

const FRIDAY = '2026-05-15';
const SATURDAY = '2026-05-16';

test('aDateIsWorkingWhenItsWeekdayIsInTheSchedule', () => {
  const calendar = calendarOf(parseWorkSchedule({ timeZone: 'UTC' }));

  expect([calendar.isWorkingDate(FRIDAY), calendar.isWorkingDate(SATURDAY)]).toEqual([true, false]);
});

test('everyDateIsWorkingWithoutASchedule', () => {
  expect(calendarOf().isWorkingDate(SATURDAY)).toBe(true);
});

test('theWorkingHoursOfAWorkingDateAreCounted', () => {
  const calendar = calendarOf(parseWorkSchedule({ timeZone: 'Europe/Warsaw' }));

  expect(calendar.countedTimeOf(FRIDAY)).toEqual([
    { from: Date.parse('2026-05-15T07:00:00Z'), to: Date.parse('2026-05-15T15:00:00Z') },
  ]);
});

test('noTimeOfANonWorkingDateIsCounted', () => {
  const calendar = calendarOf(parseWorkSchedule({ timeZone: 'UTC' }));

  expect(calendar.countedTimeOf(SATURDAY)).toEqual([]);
});

test('theWholeDateIsCountedWithoutASchedule', () => {
  expect(calendarOf().countedTimeOf(SATURDAY)).toEqual([
    { from: Date.parse('2026-05-16T00:00:00Z'), to: Date.parse('2026-05-17T00:00:00Z') },
  ]);
});
