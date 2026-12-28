import { InMemoryPublicHolidays, workingCalendarOf, type WorkSchedule } from '#src/domain/index.ts';

export function calendarOf(schedule?: WorkSchedule) {
  return workingCalendarOf(schedule, new InMemoryPublicHolidays());
}
