import type { LocalCacheCoverage, LocalCachePanel, LocalCacheStorage, LocalCacheSummary } from '@fluxion/pull-requests';

export function aLocalCacheSummary(overrides: Partial<LocalCacheSummary> = {}): LocalCacheSummary {
  return { autoSave: false, bytes: 0, ...overrides };
}

export function aLocalCacheStorage(overrides: Partial<LocalCacheStorage> = {}): LocalCacheStorage {
  return { autoSave: false, bytes: 0, months: 0, repositories: [], ...overrides };
}

export function aLocalCacheCoverage(overrides: Partial<LocalCacheCoverage> = {}): LocalCacheCoverage {
  return {
    months: ['2026-10'],
    inProgress: '2026-11',
    repositories: [{ repository: 'github.com/acme/app', months: ['2026-10'], cached: [] }],
    ...overrides,
  };
}

export function aLocalCachePanel(coverage: LocalCacheCoverage = aLocalCacheCoverage()): LocalCachePanel {
  return { kind: 'local-cache', coverage };
}
