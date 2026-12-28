import { dayAfter } from '#src/domain/calendar/dates.ts';
import type { DateRange } from '#src/domain/calendar/date-range.ts';
import { workingCalendarOf } from '#src/domain/calendar/working-calendar.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export function countedDays(span: DateRange, today: string, workSchedule?: WorkSchedule): number {
  const last = span.until < today ? span.until : today;
  const calendar = workingCalendarOf(workSchedule);
  let count = 0;
  for (let day = span.since; day <= last; day = dayAfter(day)) {
    if (calendar.isWorkingDate(day)) count += 1;
  }
  return count;
}
