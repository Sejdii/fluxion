import type { Dashboard, LocalCacheCoverage, LocalCacheStorage, LocalCacheSummary } from '@fluxion/core';
import { queryKey, type Query } from './query.js';
import { refreshStorage, type StorageRefreshContext } from './storage-session.js';

interface LocalCacheState {
  query: Query | null;
  dashboard: Dashboard | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
}

export interface SummaryContext {
  source: { localCache(): Promise<LocalCacheSummary> };
  store: { update(change: { localCache: LocalCacheSummary }): void };
}

export interface LocalCacheContext extends StorageRefreshContext {
  source: StorageRefreshContext['source'] &
    SummaryContext['source'] & {
      turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
      saveRange(query: Query): Promise<LocalCacheCoverage>;
      dashboard(query: Query, refresh: boolean): Promise<Dashboard>;
    };
  store: { getState(): LocalCacheState; update(change: Partial<LocalCacheState>): void };
  pullRequests: {
    updateCoverage(query: Query, localCache: LocalCacheCoverage): void;
    forget(): void;
  };
}

export function showLocalCacheSummary({ source, store }: SummaryContext): void {
  source.localCache().then(
    (localCache) => store.update({ localCache }),
    () => undefined,
  );
}

function showCoverage(context: LocalCacheContext, query: Query, localCache: LocalCacheCoverage): void {
  context.pullRequests.updateCoverage(query, localCache);
  const { dashboard, query: shown } = context.store.getState();
  if (dashboard && shown && queryKey(shown) === queryKey(query))
    context.store.update({ dashboard: { ...dashboard, localCache } });
}

export function afterDelete(context: LocalCacheContext): void {
  context.pullRequests.forget();
  showFreshCoverage(context);
}

export function saveRange(context: LocalCacheContext): void {
  const { query, saving } = context.store.getState();
  if (!query || saving) return;
  context.store.update({ saving: true, localCacheError: null });
  context.source.saveRange(query).then(
    (localCache) => {
      showCoverage(context, query, localCache);
      context.store.update({ saving: false });
      showLocalCacheSummary(context);
      refreshStorage(context);
    },
    (error: Error) => context.store.update({ saving: false, localCacheError: error.message }),
  );
}

function showFreshCoverage(context: LocalCacheContext): void {
  const { query } = context.store.getState();
  if (!query) return;
  context.source.dashboard(query, false).then(
    ({ localCache }) => localCache && showCoverage(context, query, localCache),
    () => undefined,
  );
}

export function turnAutoSave(context: LocalCacheContext, on: boolean): void {
  const { source, store } = context;
  const before = store.getState().localCache;
  store.update({ localCacheError: null, ...(before ? { localCache: { ...before, autoSave: on } } : {}) });
  source.turnAutoSave(on).then(
    (localCache) => {
      store.update({ localCache });
      if (on) showFreshCoverage(context);
      refreshStorage(context);
    },
    (error: Error) => store.update({ localCache: before, localCacheError: error.message }),
  );
}
