import type { AgentListUseCases, DashboardUseCases, LocalCacheUseCases, SprintUseCases } from '@fluxion/core';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  localCache: Pick<LocalCacheUseCases, 'status' | 'storage' | 'clear' | 'turnAutoSave' | 'saveViewedRange'>;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  agents: AgentListUseCases;
}
