import type { GroupAvailability } from '@fluxion/insight';

export function aGroup(overrides: Partial<GroupAvailability> = {}): GroupAvailability {
  return {
    id: 'pr',
    label: 'Pull requests',
    description: 'PRs',
    noun: 'merged PRs',
    loadingMessages: ['Loading all 7 metrics…'],
    options: ['includeAgents', 'onlyAuthor'],
    chartCount: 7,
    available: true,
    ...overrides,
  };
}
