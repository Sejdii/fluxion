import type { ProgressListener } from '../features/dashboard/dashboard-progress.js';
import { UsageError } from '@fluxion/insight';
import type { GroupResult } from '../group-result.js';
import { groupAvailability, type GroupAvailability, type MetricGroup } from '../metric-groups.js';
import type { RepositoryLocator, RepositoryOption } from '../repositories/repository-locator.js';
import { queryResolverOf, type DashboardQuery, type QueryResolverPorts } from './query-resolver.js';
import { selectRepositories } from './repository-selection.js';
import type { StartingChoices } from './starting-values.js';

export interface GroupsQuery {
  repos?: string[];
  refresh: boolean;
}

export interface DashboardUseCases {
  timeZone: string | null;
  groupIds: readonly string[];
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
  repositories(): Promise<RepositoryOption[]>;
  refresh(): Promise<void>;
}

export interface DashboardUseCasePorts extends QueryResolverPorts {
  groups: readonly MetricGroup[];
  repositories: RepositoryLocator;
  start?: Pick<StartingChoices, 'repos' | 'workSchedule'>;
}

export function createDashboardUseCases(ports: DashboardUseCasePorts): DashboardUseCases {
  const { groups } = ports;
  const selection = selectRepositories(ports.repositories, ports.start?.repos);
  const resolve = queryResolverOf(ports);
  const refresh = async () => {
    await Promise.all(groups.map((group) => group.refresh()));
  };
  return {
    timeZone: ports.start?.workSchedule?.timeZone ?? null,
    groupIds: groups.map(({ listing }) => listing.id),
    read: async (groupId, query, onProgress) => {
      const group = groups.find(({ listing }) => listing.id === groupId);
      if (!group) throw new UsageError(`Unknown metric group "${groupId}"`);
      return group.read(await resolve(query), onProgress);
    },
    groups: async (query) => {
      if (query.refresh) groups.forEach((group) => group.recheckAvailability());
      return groupAvailability(groups, await selection.optionsOf(query.repos));
    },
    repositories: selection.options,
    refresh,
  };
}
