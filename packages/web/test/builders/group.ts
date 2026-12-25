import type { GroupAvailability } from '@fluxion/core';

export function aGroup(overrides: Partial<GroupAvailability> = {}): GroupAvailability {
  return { id: 'pr', label: 'Pull requests', description: 'PRs', chartCount: 7, available: true, ...overrides };
}
