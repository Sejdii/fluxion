import { UsageError } from './errors.ts';
import { declaredBy, type MetricOption } from './metric-option.ts';
import { groupAvailability, type GroupAvailability, type MetricGroup, type Repository } from './metric-group.ts';
import type { ProgressListener } from './progress.ts';
import { queryResolverOf, type DashboardQuery, type QueryResolverPorts } from './query-resolver.ts';
import type { GroupResult } from './result/group-result.ts';

export interface GroupsQuery {
  repos?: string[];
  refresh: boolean;
}

export interface RepositoryChoices {
  options(): Promise<Repository[]>;
  optionsOf(paths: string[] | undefined): Promise<Repository[]>;
}

export interface DashboardUseCases {
  timeZone: string | null;
  groupIds: readonly string[];
  options: readonly MetricOption[];
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
  repositories(): Promise<Repository[]>;
  refresh(): Promise<void>;
}

export interface DashboardUseCasePorts extends QueryResolverPorts {
  groups: readonly MetricGroup[];
  repositories: RepositoryChoices;
}

export function createDashboardUseCases(ports: DashboardUseCasePorts): DashboardUseCases {
  const { groups, repositories } = ports;
  const resolve = queryResolverOf(ports);
  const refresh = async () => {
    await Promise.all(groups.map((group) => group.refresh()));
  };
  return {
    timeZone: ports.start?.workSchedule?.timeZone ?? null,
    groupIds: groups.map(({ listing }) => listing.id),
    options: declaredBy(groups.flatMap(({ listing }) => listing.metrics())),
    read: async (groupId, query, onProgress) => {
      const group = groups.find(({ listing }) => listing.id === groupId);
      if (!group) throw new UsageError(`Unknown metric group "${groupId}"`);
      return group.read(await resolve(query), onProgress);
    },
    groups: async (query) => {
      if (query.refresh) groups.forEach((group) => group.recheckAvailability());
      return groupAvailability(groups, await repositories.optionsOf(query.repos));
    },
    repositories: () => repositories.options(),
    refresh,
  };
}
