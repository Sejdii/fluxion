import type { DashboardUseCases } from '@fluxion/insight';
import { fakeDashboard } from '@fluxion/pull-requests/testing';
import type { ServerDependencies } from '#src/index.ts';

type Overrides = Partial<Omit<ServerDependencies, 'dashboard'>> & { dashboard?: Partial<DashboardUseCases> };

export function fakeDependencies({ dashboard = {}, ...others }: Overrides = {}): ServerDependencies {
  return { dashboard: fakeDashboard(dashboard), routes: [], ...others };
}
