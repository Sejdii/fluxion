import type { DashboardUseCases } from '@fluxion/insight';
import type { HttpRoutes } from '@fluxion/insight/http';

export interface ServerDependencies {
  dashboard: DashboardUseCases;
  routes: readonly HttpRoutes[];
}
