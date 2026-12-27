import type { AgentListUseCases } from '@fluxion/people';
import type { DashboardUseCases, SprintUseCases } from '@fluxion/insight';
import type { HttpRoutes } from '@fluxion/insight/http';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  agents: AgentListUseCases;
  routes: readonly HttpRoutes[];
}
