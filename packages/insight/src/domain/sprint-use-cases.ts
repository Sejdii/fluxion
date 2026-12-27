import { shownSprint, sprintFrom, type ShownSprint, type Sprint } from '#src/domain/calendar/sprint.ts';
import type { SprintSetting } from '#src/domain/sprint-setting.ts';

async function showSprint(setting: SprintSetting, now: Date, timeZone?: string): Promise<ShownSprint | undefined> {
  const sprint = await setting.get();
  return sprint && shownSprint(sprint, now, timeZone);
}

async function setSprint(
  setting: SprintSetting,
  { start, end }: Sprint,
  now: Date,
  timeZone?: string,
): Promise<ShownSprint> {
  const sprint = sprintFrom(start, end);
  await setting.set(sprint);
  return shownSprint(sprint, now, timeZone);
}

export async function sprintOfPeriod(setting: SprintSetting, period: string): Promise<Sprint | undefined> {
  return period === 'sprint' ? setting.get() : undefined;
}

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
    reset: () => sprint.reset(),
  };
}

export async function withSprint<Query extends { period: string; sprint?: Sprint | undefined }>(
  setting: SprintSetting,
  query: Query,
): Promise<Query> {
  const sprint = await sprintOfPeriod(setting, query.period);
  return sprint ? { ...query, sprint } : query;
}
