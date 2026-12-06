import type { LocalCache, RepositoryUsage } from '../../caching/local-cache.js';
import { locationName } from '../../repositories/location.js';

export interface LocalCacheSummary {
  autoSave: boolean;
  bytes: number;
}

export interface LocalCacheStorage extends LocalCacheStatus {
  autoSave: boolean;
}

export interface LocalCacheStatus {
  bytes: number;
  months: number;
  repositories: RepositoryUsage[];
}

function byName(one: RepositoryUsage, other: RepositoryUsage): number {
  return locationName(one.repository).localeCompare(locationName(other.repository));
}

export async function localCacheStatus(localCache: LocalCache): Promise<LocalCacheStatus> {
  const repositories = (await localCache.usage()).toSorted(byName);
  return {
    bytes: repositories.reduce((sum, usage) => sum + usage.bytes, 0),
    months: repositories.reduce((sum, usage) => sum + usage.months, 0),
    repositories,
  };
}
