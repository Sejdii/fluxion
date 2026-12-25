import { autoSaving, type AutoSaveSetting } from '../caching/auto-save.js';
import { InMemoryCache } from '../caching/cache.js';
import { CachingPullRequestSource } from '../caching/caching-pull-request-source.js';
import type { LocalCache } from '../caching/local-cache.js';
import type { PullRequestSource } from '../source/pull-request-source.js';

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
