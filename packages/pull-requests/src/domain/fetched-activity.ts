import { autoSaving, type AutoSaveSetting } from './local-cache/auto-save.js';
import { InMemoryCache } from './local-cache/cache.js';
import { CachingPullRequestSource } from './local-cache/caching-pull-request-source.js';
import type { LocalCache } from './local-cache/local-cache.js';
import type { PullRequestSource } from './source/pull-request-source.js';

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
