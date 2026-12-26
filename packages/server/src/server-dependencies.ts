import type {
  AgentListUseCases,
  DashboardUseCases,
  LocalCacheUseCases,
  PullRequestGroup,
  SprintUseCases,
} from '@fluxion/core';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  pullRequests: Pick<PullRequestGroup, 'count'>;
  localCache: Pick<LocalCacheUseCases, 'status' | 'storage' | 'clear' | 'turnAutoSave' | 'saveViewedRange'>;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  agents: AgentListUseCases;
}
