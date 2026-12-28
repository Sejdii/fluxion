import { dayAfter } from '#src/domain/calendar/dates.ts';
import type { DateRange } from '#src/domain/calendar/date-range.ts';
import type { WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';

export function countedDates(span: DateRange, today: string, calendar: WorkingCalendar): string[] {
  const last = span.until < today ? span.until : today;
  const dates: string[] = [];
  for (let day = span.since; day <= last; day = dayAfter(day)) {
    if (calendar.isWorkingDate(day)) dates.push(day);
  }
  return dates;
}

export function countedDays(span: DateRange, today: string, calendar: WorkingCalendar): number {
  return countedDates(span, today, calendar).length;
}
