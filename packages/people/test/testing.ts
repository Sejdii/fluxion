export { recordingChange } from '#test/recording-change.ts';
import type { AgentListUseCases } from '#src/domain/index.ts';

const unused = () => Promise.reject(new Error('not used'));

export function fakeAgents(overrides: Partial<AgentListUseCases> = {}): AgentListUseCases {
  return { list: unused, add: unused, remove: unused, reset: unused, ...overrides };
}
