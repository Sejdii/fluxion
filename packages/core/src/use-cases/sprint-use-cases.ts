import type { ShownSprint } from '../calendar/sprint.js';
import { resetSprint, setSprint, showSprint } from '../features/sprint/sprint-use-cases.js';
import type { SprintSetting } from '../sprint-setting.js';

export interface SprintUseCases {
  show(timeZone?: string): Promise<ShownSprint | undefined>;
  set(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
  reset(): Promise<void>;
}

export interface SprintUseCasePorts {
  sprint: SprintSetting;
  now(): Date;
}

export function createSprintUseCases({ sprint, now }: SprintUseCasePorts): SprintUseCases {
  return {
    show: (timeZone) => showSprint(sprint, now(), timeZone),
    set: (start, end, timeZone) => setSprint(sprint, { start, end }, now(), timeZone),
    reset: () => resetSprint(sprint),
  };
}
