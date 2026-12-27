import type { RepositoryOption } from '@fluxion/workspace';

export function aRepositoryOption(overrides: Partial<RepositoryOption> = {}): RepositoryOption {
  return { path: 'app', name: 'acme/app', host: 'github.com', ...overrides };
}
