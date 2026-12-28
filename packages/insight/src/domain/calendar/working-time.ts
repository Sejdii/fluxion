import { dayAfter } from '#src/domain/calendar/dates.ts';
import { datePartsAt, datePartsOf, instantOf, isoDateOf } from '#src/domain/calendar/time-zone.ts';
import type { WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';
import { workingMinutesOf } from '#src/domain/calendar/work-schedule.ts';

const MS_PER_HOUR = 60 * 60 * 1000;

export function workingHoursBetween(calendar: WorkingCalendar, start: string, end: string): number {
  const { schedule } = calendar;
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!schedule) return (to - from) / MS_PER_HOUR;
  if (to <= from) return 0;
  const { opens, closes } = workingMinutesOf(schedule);
  const lastDate = isoDateOf(datePartsAt(to, schedule.timeZone));
  let total = 0;
  for (let date = isoDateOf(datePartsAt(from, schedule.timeZone)); date <= lastDate; date = dayAfter(date)) {
    if (calendar.isWorkingDate(date)) {
      const parts = datePartsOf(date);
      const overlapStart = Math.max(from, instantOf(parts, opens, schedule.timeZone));
      const overlapEnd = Math.min(to, instantOf(parts, closes, schedule.timeZone));
      total += Math.max(0, overlapEnd - overlapStart);
    }
  }
  return total / MS_PER_HOUR;
}
