import type { WorkSchedule } from '../calendar/work-schedule.js';

export interface StartingChoices {
  repos?: string[];
  workSchedule?: WorkSchedule;
  migration?: string;
}
