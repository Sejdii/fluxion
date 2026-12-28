import { utcDay } from '#src/domain/calendar/dates.ts';
import { utcWeekdayOf, type WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export interface WorkingCalendar {
  isWorkingDate(date: string): boolean;
}

export function workingCalendarOf(schedule?: WorkSchedule): WorkingCalendar {
  return { isWorkingDate: (date) => !schedule || schedule.days.includes(utcWeekdayOf(utcDay(date))) };
}
