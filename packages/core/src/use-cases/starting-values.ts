import type { WorkSchedule } from '@fluxion/insight';

export interface StartingChoices {
  repos?: string[];
  workSchedule?: WorkSchedule;
  migration?: string;
}
