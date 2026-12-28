import type { LocalCache, RepositoryUsage } from '#src/domain/local-cache/local-cache.ts';
import { UsageError } from '@fluxion/insight';
import { locationName, sameText } from '#src/domain/repositories/location.ts';
import type { RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import { localCacheStatus } from '#src/domain/local-cache/local-cache-status.ts';

export interface ClearedLocalCache {
  repositories: number;
  months: number;
  bytes: number;
}

function clearedOf(repositories: RepositoryUsage[]): ClearedLocalCache {
  return {
    repositories: repositories.length,
    months: repositories.reduce((sum, usage) => sum + usage.months, 0),
    bytes: repositories.reduce((sum, usage) => sum + usage.bytes, 0),
  };
}

function cachedRepository(repositories: RepositoryUsage[], repository: RepositoryRef): RepositoryUsage {
  const name = locationName(repository);
  const found = repositories.find((usage) => sameText(locationName(usage.repository), name));
  if (found) return found;
  const held = repositories.map((usage) => locationName(usage.repository));
  const holds = held.length === 0 ? '' : `. It holds: ${held.join(', ')}`;
  throw new UsageError(`The local cache holds nothing for ${name}${holds}`);
}
export async function clearLocalCache(localCache: LocalCache, repository?: RepositoryRef): Promise<ClearedLocalCache> {
  const { repositories } = await localCacheStatus(localCache);
  if (repository === undefined) {
    await localCache.deleteAll();
    return clearedOf(repositories);
  }
  const usage = cachedRepository(repositories, repository);
  await localCache.deleteRepository(usage.repository);
  return clearedOf([usage]);
}
