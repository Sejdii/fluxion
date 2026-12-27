import type { DashboardUseCases } from '@fluxion/insight';
import { fakeAgents, fakeDashboard, fakeSprint } from '../../pull-requests/test/domain/use-case-fakes.js';
import type { ServerDependencies } from '../src/index.js';

type Overrides = Partial<Omit<ServerDependencies, 'dashboard'>> & { dashboard?: Partial<DashboardUseCases> };

export function fakeDependencies({ dashboard = {}, ...others }: Overrides = {}): ServerDependencies {
  return {
    dashboard: fakeDashboard(dashboard),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    routes: [],
    ...others,
  };
}
