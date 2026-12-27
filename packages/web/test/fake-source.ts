import type { DashboardSource } from '../src/dashboard-state.ts';
import { aGroup } from './builders/group.ts';
import { aLocalCacheSummary } from './builders/local-cache.ts';
import { aRepositoryOption } from './builders/repository-option.ts';

const unused = () => Promise.reject(new Error('not used'));

type Answer = DashboardSource['result'] extends (group: string, ...rest: infer Rest) => infer Result
  ? (...rest: Rest) => Result
  : never;

export function byGroup(answers: Record<string, Answer>): DashboardSource['result'] {
  return (group, ...rest) => (answers[group] ?? unused)(...rest);
}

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
    result: unused,
    turnAutoSave: unused,
    saveRange: unused,
    storage: unused,
    deleteRepository: unused,
    deleteAll: unused,
    ...overrides,
  };
}
