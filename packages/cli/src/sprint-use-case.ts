import { shownSprint, sprintFrom, type SprintSetting } from '@fluxion/core';
import type { SprintUseCase } from './http/dashboard-app.js';
import type { SprintRunners } from './sprint-command.js';

export function sprintUseCase(setting: SprintSetting, now: () => Date): SprintUseCase {
  return {
    show: async (timeZone) => {
      const sprint = await setting.get();
      return sprint && shownSprint(sprint, now(), timeZone);
    },
    set: async (start, end, timeZone) => {
      const sprint = sprintFrom(start, end);
      await setting.set(sprint);
      return shownSprint(sprint, now(), timeZone);
    },
  };
}

export function sprintRunners(setting: SprintSetting, now: () => Date): SprintRunners {
  const { show, set } = sprintUseCase(setting, now);
  return { showSprint: show, setSprint: set, resetSprint: () => setting.reset() };
}
