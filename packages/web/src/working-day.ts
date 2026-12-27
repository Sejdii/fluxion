import type { WorkSchedule } from '@fluxion/insight';

const HOURS_PER_CLOCK_DAY = 24;
const MINUTES_PER_HOUR = 60;

export interface WorkingDay {
  hours: number;
  scheduled: boolean;
}

export const CLOCK_DAY: WorkingDay = { hours: HOURS_PER_CLOCK_DAY, scheduled: false };

function hoursOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours + minutes / MINUTES_PER_HOUR;
}

export function workingDayOf(schedule: WorkSchedule | null | undefined): WorkingDay {
  if (!schedule) return CLOCK_DAY;
  return { hours: hoursOf(schedule.end) - hoursOf(schedule.start), scheduled: true };
}
