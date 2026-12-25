import type {
  AgentListUseCases,
  GroupAvailability,
  GroupResult,
  LocalCacheCoverage,
  LocalCacheStorage,
  LocalCacheSummary,
  MetricOptions,
  ProgressListener,
  PullRequestCount,
  RepositoryOption,
  RepositoryRef,
  SprintUseCases,
  WorkSchedule,
} from '@fluxion/core';

export interface DashboardQuery {
  period: string;
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
  options?: MetricOptions;
}

export interface CountQuery {
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
}

export interface LocalCacheUseCase {
  status(): Promise<LocalCacheSummary>;
  storage(): Promise<LocalCacheStorage>;
  deleteRepository(repository: RepositoryRef): Promise<LocalCacheStorage>;
  deleteAll(): Promise<LocalCacheStorage>;
  turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
  saveRange(query: DashboardQuery): Promise<LocalCacheCoverage>;
}

export interface GroupsQuery {
  repos?: string[];
  refresh: boolean;
}

export interface DashboardUseCase {
  agents: AgentListUseCases;
  timeZone: string | null;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  localCache: LocalCacheUseCase;
  count(query: CountQuery): Promise<PullRequestCount>;
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  refresh(): Promise<void>;
  repositories(): Promise<RepositoryOption[]>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
}
