import { utcDay } from '#src/domain/calendar/dates.ts';
import { utcWeekdayOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export interface WorkingCalendar {
  isWorkingDate(date: string): boolean;
  isHoliday(date: string): boolean;
}

export function workingCalendarOf(schedule?: WorkSchedule): WorkingCalendar {
  const holidays = new Set(schedule?.holidays);
  const isWorkingWeekday = (date: string) => !schedule || schedule.days.includes(utcWeekdayOf(utcDay(date)));
  return {
    isWorkingDate: (date) => isWorkingWeekday(date) && !holidays.has(date),
    isHoliday: (date) => holidays.has(date) && isWorkingWeekday(date),
  };
}
