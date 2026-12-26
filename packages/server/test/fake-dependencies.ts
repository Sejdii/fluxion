import type { DashboardUseCases } from '@fluxion/core';
import {
  fakeAgents,
  fakeDashboard,
  fakeLocalCache,
  fakePullRequests,
  fakeSprint,
} from '../../core/test/use-case-fakes.js';
import type { ServerDependencies } from '../src/index.js';

type Overrides = Partial<Omit<ServerDependencies, 'dashboard'>> & { dashboard?: Partial<DashboardUseCases> };

export function fakeDependencies({ dashboard = {}, ...others }: Overrides = {}): ServerDependencies {
  return {
    dashboard: fakeDashboard(dashboard),
    pullRequests: fakePullRequests(),
    localCache: fakeLocalCache(),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    ...others,
  };
}
