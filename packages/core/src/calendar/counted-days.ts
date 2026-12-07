import { dayAfter, utcDay } from './dates.js';
import type { DateRange } from './date-range.js';
import { isWorkingWeekday, type WorkSchedule } from '../metrics/work-schedule.js';

export function countedDays(span: DateRange, today: string, workSchedule?: WorkSchedule): number {
  const last = span.until < today ? span.until : today;
  let count = 0;
  for (let day = span.since; day <= last; day = dayAfter(day)) {
    if (!workSchedule || isWorkingWeekday(workSchedule, utcDay(day))) count += 1;
  }
  return count;
}
