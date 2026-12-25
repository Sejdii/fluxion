import type { DashboardUseCase, LocalCacheUseCase } from '../src/index.js';
import { fakeAgents, fakeSprint } from '../../core/test/use-case-fakes.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeLocalCache(overrides: Partial<LocalCacheUseCase> = {}): LocalCacheUseCase {
  return {
    status: unused,
    storage: unused,
    deleteRepository: unused,
    deleteAll: unused,
    turnAutoSave: unused,
    saveRange: unused,
    ...overrides,
  };
}

export function fakeDashboard(overrides: Partial<DashboardUseCase> = {}): DashboardUseCase {
  return {
    timeZone: null,
    sprint: fakeSprint(),
    agents: fakeAgents(),
    localCache: fakeLocalCache(),
    count: unused,
    read: unused,
    refresh: unused,
    repositories: unused,
    groups: unused,
    ...overrides,
  };
}
