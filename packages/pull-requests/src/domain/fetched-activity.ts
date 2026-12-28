import { autoSaving, type AutoSaveSetting } from '#src/domain/local-cache/auto-save.ts';
import { InMemoryCache } from '#src/domain/local-cache/cache.ts';
import { CachingPullRequestSource } from '#src/domain/local-cache/caching-pull-request-source.ts';
import type { LocalCache } from '#src/domain/local-cache/local-cache.ts';
import type { PullRequestSource } from '#src/domain/source/pull-request-source.ts';

export interface FetchedActivityPorts {
  pullRequests: PullRequestSource;
  localCache: LocalCache;
  autoSave: AutoSaveSetting;
  now(): Date;
}

export function createFetchedActivity({
  pullRequests,
  localCache,
  autoSave,
  now,
}: FetchedActivityPorts): CachingPullRequestSource {
  return new CachingPullRequestSource(pullRequests, new InMemoryCache(), now, autoSaving(localCache, autoSave));
}
