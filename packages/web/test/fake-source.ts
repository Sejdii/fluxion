import type { DashboardSource } from '../src/dashboard-state.js';
import { aGroup, aLocalCacheSummary, aRepositoryOption } from './builders.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeSource(overrides: Partial<DashboardSource> = {}): DashboardSource {
  return {
    repositories: async () => [aRepositoryOption()],
    groups: async () => [aGroup()],
    count: async () => 5,
    timeZone: async () => null,
    sprint: async () => null,
    localCache: async () => aLocalCacheSummary(),
    saveSprint: unused,
    agents: unused,
    addAgent: unused,
    removeAgent: unused,
    resetAgents: unused,
    dashboard: unused,
    gitDashboard: unused,
    turnAutoSave: unused,
    saveRange: unused,
    storage: unused,
    deleteRepository: unused,
    deleteAll: unused,
    ...overrides,
  };
}
