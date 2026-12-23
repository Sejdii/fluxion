import type {
  AgentListUseCase,
  DashboardUseCase,
  LocalCacheUseCase,
  SprintUseCase,
} from '../src/http/dashboard-app.js';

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

export function fakeSprint(overrides: Partial<SprintUseCase> = {}): SprintUseCase {
  return { show: unused, set: unused, ...overrides };
}

export function fakeAgents(overrides: Partial<AgentListUseCase> = {}): AgentListUseCase {
  return { list: unused, add: unused, remove: unused, reset: unused, ...overrides };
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
