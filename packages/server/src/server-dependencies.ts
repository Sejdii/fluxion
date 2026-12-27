import type { AgentListUseCases } from '@fluxion/people';
import type { DashboardUseCases, SprintUseCases } from '@fluxion/insight';
import type { LocalCacheUseCases, PullRequestGroup } from '@fluxion/pull-requests';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  pullRequests: Pick<PullRequestGroup, 'count'>;
  localCache: Pick<LocalCacheUseCases, 'status' | 'storage' | 'clear' | 'turnAutoSave' | 'saveViewedRange'>;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  agents: AgentListUseCases;
}
