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

const OUTSIDE = { hours: '08:00-16:00', timeZone: 'Europe/Warsaw', outsideHours: true };

function interval(from: string, to: string) {
  return { from: Date.parse(from), to: Date.parse(to) };
}

test('withOutsideHoursAWorkingDateIsCountedBeforeAndAfterTheWorkingHours', () => {
  const calendar = calendarOf(parseWorkSchedule(OUTSIDE));

  expect(calendar.countedTimeOf(FRIDAY)).toEqual([
    interval('2026-05-14T22:00:00Z', '2026-05-15T06:00:00Z'),
    interval('2026-05-15T14:00:00Z', '2026-05-15T22:00:00Z'),
  ]);
});

test('withOutsideHoursTheWholeOfANonWorkingDateIsCounted', () => {
  const calendar = calendarOf(parseWorkSchedule(OUTSIDE));

  expect(calendar.countedTimeOf(SATURDAY)).toEqual([interval('2026-05-15T22:00:00Z', '2026-05-16T22:00:00Z')]);
});

test('withOutsideHoursADaylightSavingDateIsAnHourShorter', () => {
  const calendar = calendarOf(parseWorkSchedule(OUTSIDE));

  expect(calendar.countedTimeOf('2026-03-29')).toEqual([interval('2026-03-28T23:00:00Z', '2026-03-29T22:00:00Z')]);
});

test('oneDayWithOutsideHoursIsTheRestOfTwentyFourHours', () => {
  expect(calendarOf(parseWorkSchedule(OUTSIDE)).dayHours).toBe(16);
});

test('withOutsideHoursEveryDateIsWorking', () => {
  const calendar = calendarOf(parseWorkSchedule({ ...OUTSIDE, holidays: FRIDAY }));

  expect([calendar.isWorkingDate(FRIDAY), calendar.isWorkingDate(SATURDAY)]).toEqual([true, true]);
});

test('withOutsideHoursADayOffIsNotMarkedAsAHoliday', () => {
  expect(calendarOf(parseWorkSchedule({ ...OUTSIDE, holidays: FRIDAY })).isHoliday(FRIDAY)).toBe(false);
});
