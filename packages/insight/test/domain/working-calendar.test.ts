import { expect, test } from 'vitest';
import { parseWorkSchedule, workingCalendarOf } from '#src/domain/index.ts';

const FRIDAY = '2026-05-15';
const SATURDAY = '2026-05-16';

test('aDateIsWorkingWhenItsWeekdayIsInTheSchedule', () => {
  const calendar = workingCalendarOf(parseWorkSchedule({ timeZone: 'UTC' }));

  expect([calendar.isWorkingDate(FRIDAY), calendar.isWorkingDate(SATURDAY)]).toEqual([true, false]);
});

test('everyDateIsWorkingWithoutASchedule', () => {
  expect(workingCalendarOf().isWorkingDate(SATURDAY)).toBe(true);
});
