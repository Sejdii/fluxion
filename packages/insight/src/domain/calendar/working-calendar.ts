import { DAY_MS, utcDay } from '#src/domain/calendar/dates.ts';
import type { PublicHolidays } from '#src/domain/calendar/public-holidays.ts';
import { datePartsOf, instantOf } from '#src/domain/calendar/time-zone.ts';
import { utcWeekdayOf, workingMinutesOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import { UsageError } from '#src/domain/errors.ts';

const HOURS_PER_CLOCK_DAY = 24;
const MINUTES_PER_HOUR = 60;

export interface CountedInterval {
  from: number;
  to: number;
}

export interface WorkingCalendar {
  schedule: WorkSchedule | undefined;
  isWorkingDate(date: string): boolean;
  isHoliday(date: string): boolean;
  countedTimeOf(date: string): CountedInterval[];
  dayHours: number;
}

function dayHoursOf(schedule: WorkSchedule | undefined): number {
  if (!schedule) return HOURS_PER_CLOCK_DAY;
  const { opens, closes } = workingMinutesOf(schedule);
  return (closes - opens) / MINUTES_PER_HOUR;
}

function countedIntervalOf(schedule: WorkSchedule | undefined, date: string): CountedInterval {
  if (!schedule) {
    const from = utcDay(date).getTime();
    return { from, to: from + DAY_MS };
  }
  const { opens, closes } = workingMinutesOf(schedule);
  const parts = datePartsOf(date);
  return { from: instantOf(parts, opens, schedule.timeZone), to: instantOf(parts, closes, schedule.timeZone) };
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
  const isWorkingDate = (date: string) => isWorkingWeekday(date) && !isDayOff(date);
  return {
    schedule,
    isWorkingDate,
    isHoliday: (date) => isDayOff(date) && isWorkingWeekday(date),
    countedTimeOf: (date) => (isWorkingDate(date) ? [countedIntervalOf(schedule, date)] : []),
    dayHours: dayHoursOf(schedule),
  };
}

export function scheduleFactsOf({ schedule, dayHours }: WorkingCalendar): {
  workSchedule?: WorkSchedule;
  dayHours: number;
} {
  return { ...(schedule ? { workSchedule: schedule } : {}), dayHours };
}

export function checkHolidayCountry(schedule: WorkSchedule | undefined, publicHolidays: PublicHolidays): void {
  publicHolidayCheckFor(schedule?.holidayCountry, publicHolidays);
}
