import type { WebKit } from '@fluxion/insight/web';
import type { LocalCacheCoverage, LocalCacheStorage, LocalCacheSummary } from '@fluxion/pull-requests';

export interface PullRequestsSource {
  count(countQuery: string): Promise<number>;
  localCache(): Promise<LocalCacheSummary>;
  turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
  saveRange(queryString: string): Promise<LocalCacheCoverage>;
  storage(): Promise<LocalCacheStorage>;
  deleteRepository(name: string): Promise<LocalCacheStorage>;
  deleteAll(): Promise<LocalCacheStorage>;
}

export function httpSource({ json, job }: Pick<WebKit, 'json' | 'job'>): PullRequestsSource {
  return {
    count: async (countQuery) => (await json<{ count: number }>(`/api/pr/count?${countQuery}`)).count,
    localCache: () => json('/api/local-cache'),
    turnAutoSave: (on) =>
      json('/api/local-cache/auto-save', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ on }),
      }),
    saveRange: (queryString) => job('/api/local-cache/jobs', queryString),
    storage: () => json('/api/local-cache/storage'),
    deleteRepository: (name) =>
      json(`/api/local-cache/repositories?name=${encodeURIComponent(name)}`, { method: 'DELETE' }),
    deleteAll: () => json('/api/local-cache', { method: 'DELETE' }),
  };
}
