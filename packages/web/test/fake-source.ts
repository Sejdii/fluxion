import type { DashboardSource } from '../src/dashboard-state.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeSource(overrides: Partial<DashboardSource> = {}): DashboardSource {
  return {
    repositories: async () => [{ path: 'app', name: 'acme/app', host: 'github.com' }],
    groups: async () => [{ id: 'pr', label: 'Pull requests', description: 'PRs', chartCount: 7, available: true }],
    count: async () => 5,
    timeZone: async () => null,
    sprint: async () => null,
    localCache: async () => ({ autoSave: false, bytes: 0 }),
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
