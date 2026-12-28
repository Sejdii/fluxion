import type { SprintUseCases } from '#src/domain/index.ts';

const unused = () => Promise.reject(new Error('not used'));

export function fakeSprint(overrides: Partial<SprintUseCases> = {}): SprintUseCases {
  return { show: unused, set: unused, reset: unused, ...overrides };
}
