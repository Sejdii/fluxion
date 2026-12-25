import {
  fakeMetrics,
  fakeHistoryExport,
  fakeAgents,
  fakeDashboardPort,
  fakeSprint,
} from '../../core/test/use-case-fakes.js';
import type { Runners } from '../src/program.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeRunners(overrides: Partial<Runners> = {}): Runners {
  return {
    metrics: fakeMetrics(),
    history: fakeHistoryExport(),
    saveToLocalCache: unused,
    localCacheStatus: unused,
    clearLocalCache: unused,
    turnAutoSave: unused,
    dashboardPort: fakeDashboardPort(),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    serve: unused,
    ...overrides,
  };
}
