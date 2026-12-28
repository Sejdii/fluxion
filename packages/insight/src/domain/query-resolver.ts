import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import type { GroupQuery } from '#src/domain/metric-group.ts';
import type { MetricOptions } from '#src/domain/metric-option.ts';
import { overrideWorkSchedule, type RequestedWorkSchedule } from '#src/domain/override-work-schedule.ts';
import type { SprintSetting } from '#src/domain/sprint-setting.ts';
import { sprintOfPeriod } from '#src/domain/sprint-use-cases.ts';

export interface DashboardQuery {
  period: string;
  fitPeriod?: boolean;
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: RequestedWorkSchedule;
  options?: MetricOptions;
}

export interface QueryResolverPorts {
  sprint: SprintSetting;
  start?: { workSchedule?: WorkSchedule };
}

export function scheduleOverride(atStart: WorkSchedule | undefined) {
  return (requested: RequestedWorkSchedule | undefined): { workSchedule?: WorkSchedule } => {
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
