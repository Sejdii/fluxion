import { dayAfter } from '#src/domain/calendar/dates.ts';
import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';

export function countedDays(span: DateRange, today: string, calendar: WorkingCalendar): number {
  const last = span.until < today ? span.until : today;
  let count = 0;
  for (let day = span.since; day <= last; day = dayAfter(day)) {
    if (calendar.isWorkingDate(day)) count += 1;
  }
  return count;
}
