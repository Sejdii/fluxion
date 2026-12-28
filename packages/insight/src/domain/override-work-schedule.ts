import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';

export type RequestedWorkSchedule = WorkSchedule | 'off';

export function overrideWorkSchedule(
  atStart: WorkSchedule | undefined,
  requested: RequestedWorkSchedule | undefined,
): WorkSchedule | undefined {
  if (requested === 'off') return undefined;
  return requested ?? atStart;
}
