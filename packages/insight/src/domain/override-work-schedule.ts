import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export function overrideWorkSchedule(
  atStart: WorkSchedule | undefined,
  requested: WorkSchedule | null | undefined,
): WorkSchedule | undefined {
  return requested === undefined ? atStart : (requested ?? undefined);
}
