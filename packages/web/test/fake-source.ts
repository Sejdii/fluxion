import type { DashboardSource } from '../src/dashboard-state.js';
import { aGroup } from './builders/group.js';
import { aRepositoryOption } from './builders/repository-option.js';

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
    timeZone: async () => null,
    sprint: async () => null,
    saveSprint: unused,
    agents: unused,
    addAgent: unused,
    removeAgent: unused,
    resetAgents: unused,
    result: unused,
    ...overrides,
  };
}
