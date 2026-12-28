import { utcDay } from '#src/domain/calendar/dates.ts';
import { utcWeekdayOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export interface WorkingCalendar {
  isWorkingDate(date: string): boolean;
}

export function workingCalendarOf(schedule?: WorkSchedule): WorkingCalendar {
  const holidays = new Set(schedule?.holidays);
  return {
    isWorkingDate: (date) => !schedule || (schedule.days.includes(utcWeekdayOf(utcDay(date))) && !holidays.has(date)),
  };
}
