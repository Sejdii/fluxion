import { autoSaving, type AutoSaveSetting } from './local-cache/auto-save.ts';
import { InMemoryCache } from './local-cache/cache.ts';
import { CachingPullRequestSource } from './local-cache/caching-pull-request-source.ts';
import type { LocalCache } from './local-cache/local-cache.ts';
import type { PullRequestSource } from './source/pull-request-source.ts';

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
