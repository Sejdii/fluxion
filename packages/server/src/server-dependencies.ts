import type { AgentListUseCases } from '@fluxion/people';
import type { DashboardUseCases, HolidayPlaceUseCases, SprintUseCases } from '@fluxion/insight';
import type { HttpRoutes } from '@fluxion/insight/http';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  sprint: Pick<SprintUseCases, 'show' | 'set'>;
  agents: AgentListUseCases;
  holidayPlaces: HolidayPlaceUseCases;
  routes: readonly HttpRoutes[];
}
