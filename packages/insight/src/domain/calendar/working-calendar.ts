import { utcDay } from '#src/domain/calendar/dates.ts';
import type { PublicHolidays } from '#src/domain/calendar/public-holidays.ts';
import { utcWeekdayOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import { UsageError } from '#src/domain/errors.ts';

export interface WorkingCalendar {
  schedule: WorkSchedule | undefined;
  isWorkingDate(date: string): boolean;
  isHoliday(date: string): boolean;
}

function publicHolidayCheckFor(code: string | undefined, publicHolidays: PublicHolidays): (date: string) => boolean {
  if (code === undefined) return () => false;
  if (!publicHolidays.knows(code))
    throw new UsageError(`Unknown holiday country or region "${code}". Use a code such as PL or DE-BY`);
  return (date) => publicHolidays.isPublicHoliday(code, date);
}

export function workingCalendarOf(schedule: WorkSchedule | undefined, publicHolidays: PublicHolidays): WorkingCalendar {
  const ownDates = new Set(schedule?.holidays);
  const isPublicHoliday = publicHolidayCheckFor(schedule?.holidayCountry, publicHolidays);
  const isDayOff = (date: string) => ownDates.has(date) || isPublicHoliday(date);
  const isWorkingWeekday = (date: string) => !schedule || schedule.days.includes(utcWeekdayOf(utcDay(date)));
  return {
    schedule,
    isWorkingDate: (date) => isWorkingWeekday(date) && !isDayOff(date),
    isHoliday: (date) => isDayOff(date) && isWorkingWeekday(date),
  };
}

export function checkHolidayCountry(schedule: WorkSchedule | undefined, publicHolidays: PublicHolidays): void {
  publicHolidayCheckFor(schedule?.holidayCountry, publicHolidays);
}
