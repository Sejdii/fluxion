import type { AgentListUseCases, DashboardPortUseCases, SprintUseCases } from '../src/index.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeSprint(overrides: Partial<SprintUseCases> = {}): SprintUseCases {
  return { show: unused, set: unused, reset: unused, ...overrides };
}

export function fakeAgents(overrides: Partial<AgentListUseCases> = {}): AgentListUseCases {
  return { list: unused, add: unused, remove: unused, reset: unused, ...overrides };
}

export function fakeDashboardPort(overrides: Partial<DashboardPortUseCases> = {}): DashboardPortUseCases {
  return { show: unused, set: unused, reset: unused, choose: unused, ...overrides };
}
