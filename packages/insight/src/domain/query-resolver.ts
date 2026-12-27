import type { WorkSchedule } from './calendar/work-schedule.ts';
import type { GroupQuery } from './metric-group.ts';
import type { MetricOptions } from './metric-option.ts';
import { overrideWorkSchedule } from './override-work-schedule.ts';
import type { SprintSetting } from './sprint-setting.ts';
import { sprintOfPeriod } from './sprint-use-cases.ts';

export interface DashboardQuery {
  period: string;
  fitPeriod?: boolean;
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
  options?: MetricOptions;
}

export interface QueryResolverPorts {
  sprint: SprintSetting;
  start?: { workSchedule?: WorkSchedule };
}

export function scheduleOverride(atStart: WorkSchedule | undefined) {
  return (requested: WorkSchedule | null | undefined): { workSchedule?: WorkSchedule } => {
    const workSchedule = overrideWorkSchedule(atStart, requested);
    return workSchedule ? { workSchedule } : {};
  };
}

export function queryResolverOf({ sprint: setting, start }: QueryResolverPorts) {
  const scheduleOf = scheduleOverride(start?.workSchedule);
  return async ({ workSchedule, ...query }: DashboardQuery): Promise<GroupQuery> => {
    const sprint = await sprintOfPeriod(setting, query.period);
    return { ...query, ...scheduleOf(workSchedule), ...(sprint ? { sprint } : {}) };
  };
}
