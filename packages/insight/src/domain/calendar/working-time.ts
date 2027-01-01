import { dayAfter } from '#src/domain/calendar/dates.ts';
import { datePartsAt, isoDateOf } from '#src/domain/calendar/time-zone.ts';
import type { WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';

const MS_PER_HOUR = 60 * 60 * 1000;

export function workingHoursBetween(calendar: WorkingCalendar, start: string, end: string): number {
  const { schedule } = calendar;
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!schedule) return (to - from) / MS_PER_HOUR;
  if (to <= from) return 0;
  const lastDate = isoDateOf(datePartsAt(to, schedule.timeZone));
  let total = 0;
  for (let date = isoDateOf(datePartsAt(from, schedule.timeZone)); date <= lastDate; date = dayAfter(date)) {
    for (const counted of calendar.countedTimeOf(date))
      total += Math.max(0, Math.min(to, counted.to) - Math.max(from, counted.from));
  }
  return total / MS_PER_HOUR;
}
