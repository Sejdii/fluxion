import type {
  LocalCacheCoverage,
  LocalCachePanel,
  LocalCacheStorage,
  LocalCacheSummary,
  RepositoryUsage,
} from '@fluxion/pull-requests';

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

export function aRepositoryUsage(name: string, months = 1): RepositoryUsage {
  return {
    repository: { host: 'github.com', owner: 'acme', name },
    months,
    cachedMonths: [{ month: '2026-10', bytes: 4096, outdated: false }],
    bytes: 4096,
    outdatedMonths: 0,
    former: false,
  };
}
