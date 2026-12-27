import type { ShownSprint } from '@fluxion/insight';

export function aShownSprint(overrides: Partial<ShownSprint> = {}): ShownSprint {
  return {
    sprint: { start: '2026-05-04', end: '2026-05-15' },
    current: { since: '2026-05-18', until: '2026-05-31' },
    days: 14,
    ...overrides,
  };
}
