import type { LocalCache, RepositoryUsage } from '../../caching/local-cache.js';
import { UsageError } from '../../errors.js';
import { locationName, sameText } from '../../repositories/location.js';
import { localCacheStatus } from './local-cache-status.js';

export interface ClearedLocalCache {
  repositories: number;
  months: number;
  bytes: number;
}

const REPOSITORY_PATTERN = /^[^/\s]+\/[^/\s]+\/[^/\s]+$/;

function clearedOf(repositories: RepositoryUsage[]): ClearedLocalCache {
  return {
    repositories: repositories.length,
    months: repositories.reduce((sum, usage) => sum + usage.months, 0),
    bytes: repositories.reduce((sum, usage) => sum + usage.bytes, 0),
  };
}

function cachedRepository(repositories: RepositoryUsage[], name: string): RepositoryUsage {
  if (!REPOSITORY_PATTERN.test(name))
    throw new UsageError(`Invalid repository "${name}". Use host/owner/name, such as github.com/acme/api`);
  const found = repositories.find((usage) => sameText(locationName(usage.repository), name));
  if (found) return found;
  const held = repositories.map((usage) => locationName(usage.repository));
  const holds = held.length === 0 ? '' : `. It holds: ${held.join(', ')}`;
  throw new UsageError(`The local cache holds nothing for ${name}${holds}`);
}
export async function clearLocalCache(localCache: LocalCache, repository?: string): Promise<ClearedLocalCache> {
  const { repositories } = await localCacheStatus(localCache);
  if (repository === undefined) {
    await localCache.deleteAll();
    return clearedOf(repositories);
  }
  const usage = cachedRepository(repositories, repository);
  await localCache.deleteRepository(usage.repository);
  return clearedOf([usage]);
}
