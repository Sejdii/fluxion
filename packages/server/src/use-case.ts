import type {
  AgentEntry,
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
  ShownSprint,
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

export interface SprintUseCase {
  show(timeZone?: string): Promise<ShownSprint | undefined>;
  set(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
}

export interface AgentListUseCase {
  list(): Promise<AgentEntry[]>;
  add(entry: string): Promise<AgentEntry[]>;
  remove(entry: string): Promise<AgentEntry[]>;
  reset(): Promise<AgentEntry[]>;
}

export interface DashboardUseCase {
  agents: AgentListUseCase;
  timeZone: string | null;
  sprint: SprintUseCase;
  localCache: LocalCacheUseCase;
  count(query: CountQuery): Promise<PullRequestCount>;
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  refresh(): Promise<void>;
  repositories(): Promise<RepositoryOption[]>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
}
