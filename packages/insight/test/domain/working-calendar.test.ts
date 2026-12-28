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
