import { type WorkSchedule, sprintOfPeriod, overrideWorkSchedule, type SprintSetting } from '@fluxion/insight';
import type { GroupQuery } from '../metric-groups.js';
import type { MetricOptions } from '../metrics/metric-option.js';
import type { StartingChoices } from './starting-values.js';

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
  start?: Pick<StartingChoices, 'workSchedule'>;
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
