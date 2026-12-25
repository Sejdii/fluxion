import type { AgentListSetting } from '../agent-list.js';
import type { LocalCacheReader } from '../caching/local-cache.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';
import type { DashboardPorts, DashboardRequest } from '../features/dashboard/dashboard-query.js';
import { sprintOfPeriod } from '../features/sprint/sprint-use-cases.js';
import { overrideWorkSchedule } from '../features/work-schedule/override-work-schedule.js';
import type { ExportReader } from '../repositories/export-store.js';
import type { Migration } from '../repositories/migration.js';
import type { MetricOptions } from '../metrics/metric-option.js';
import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { SprintSetting } from '../sprint-setting.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { selectRepositories, type MigrationSources, type RepositorySelection } from './repository-selection.js';
import { NO_STARTING_VALUES, type StartingValues } from './starting-values.js';

export interface DashboardQuery {
  period: string;
  fitPeriod?: boolean;
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
  options?: MetricOptions;
}

export interface DashboardViewPorts extends Pick<MigrationSources, 'exportStore'> {
  fetchedActivity: PullRequestSource;
  repositories: RepositoryLocator;
  localCache: LocalCacheReader;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  start?: StartingValues;
}

export type ViewedPorts = DashboardPorts & { migrations: Migration[]; exports: ExportReader };

export interface DashboardView {
  selection: RepositorySelection;
  portsOf(repos: string[] | undefined): ViewedPorts;
  scheduleOf(requested: WorkSchedule | null | undefined): { workSchedule?: WorkSchedule };
  requestOf(query: Omit<DashboardQuery, 'repos'>): Promise<Omit<DashboardRequest, 'family'>>;
}

export function dashboardViewOf(ports: DashboardViewPorts): DashboardView {
  const { migrations, repos: startingRepos, workSchedule: atStart, migration } = ports.start ?? NO_STARTING_VALUES;
  const selection = selectRepositories(ports.repositories, startingRepos);
  const scheduleOf: DashboardView['scheduleOf'] = (requested) => {
    const workSchedule = overrideWorkSchedule(atStart, requested);
    return workSchedule ? { workSchedule } : {};
  };
  return {
    selection,
    portsOf: (repos) => ({
      pullRequests: ports.fetchedActivity,
      repositories: selection.requested(repos),
      migrations,
      get exports() {
        return ports.exportStore(migration);
      },
      localCache: ports.localCache,
      agentList: ports.agentList,
    }),
    scheduleOf,
    requestOf: async ({ workSchedule, ...query }) => {
      const sprint = await sprintOfPeriod(ports.sprint, query.period);
      return { ...query, ...scheduleOf(workSchedule), ...(sprint ? { sprint } : {}) };
    },
  };
}
