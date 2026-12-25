import {
  fakeAgents,
  fakeDashboardPort,
  fakeHistoryExport,
  fakeLocalCache,
  fakeMetrics,
  fakeSprint,
} from '../../core/test/use-case-fakes.js';
import type { Runners } from '../src/program.js';

export function fakeRunners(overrides: Partial<Runners> = {}): Runners {
  return {
    metrics: fakeMetrics(),
    localCache: fakeLocalCache(),
    history: fakeHistoryExport(),
    dashboardPort: fakeDashboardPort(),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    serve: () => Promise.reject(new Error('not used')),
    ...overrides,
  };
}
