import type { WorkSchedule } from '../../calendar/work-schedule.js';

export function overrideWorkSchedule(
  atStart: WorkSchedule | undefined,
  requested: WorkSchedule | null | undefined,
): WorkSchedule | undefined {
  return requested === undefined ? atStart : (requested ?? undefined);
}
