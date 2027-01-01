import { DAY_MS, utcDay } from '#src/domain/calendar/dates.ts';
import type { PublicHolidays } from '#src/domain/calendar/public-holidays.ts';
import { datePartsOf, instantOf } from '#src/domain/calendar/time-zone.ts';
import { utcWeekdayOf, workingMinutesOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import { UsageError } from '#src/domain/errors.ts';

const HOURS_PER_CLOCK_DAY = 24;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = HOURS_PER_CLOCK_DAY * MINUTES_PER_HOUR;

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
  const workingHours = (closes - opens) / MINUTES_PER_HOUR;
  return schedule.outsideHours ? HOURS_PER_CLOCK_DAY - workingHours : workingHours;
}

function clockDayOf(date: string): CountedInterval {
  const from = utcDay(date).getTime();
  return { from, to: from + DAY_MS };
}

function countedIntervalsOf(schedule: WorkSchedule, date: string, isScheduledWorkDate: boolean): CountedInterval[] {
  const { opens, closes } = workingMinutesOf(schedule);
  const parts = datePartsOf(date);
  const between = (from: number, to: number) => ({
    from: instantOf(parts, from, schedule.timeZone),
    to: instantOf(parts, to, schedule.timeZone),
  });
  if (!schedule.outsideHours) return isScheduledWorkDate ? [between(opens, closes)] : [];
  if (!isScheduledWorkDate) return [between(0, MINUTES_PER_DAY)];
  return [between(0, opens), between(closes, MINUTES_PER_DAY)];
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
  const isScheduledWorkDate = (date: string) => isWorkingWeekday(date) && !isDayOff(date);
  const everyDateCounts = schedule?.outsideHours === true;
  return {
    schedule,
    isWorkingDate: (date) => everyDateCounts || isScheduledWorkDate(date),
    isHoliday: (date) => !everyDateCounts && isDayOff(date) && isWorkingWeekday(date),
    countedTimeOf: (date) =>
      schedule ? countedIntervalsOf(schedule, date, isScheduledWorkDate(date)) : [clockDayOf(date)],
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
