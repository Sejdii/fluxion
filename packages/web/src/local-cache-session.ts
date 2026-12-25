import type { Dashboard, LocalCacheCoverage, LocalCacheStorage, LocalCacheSummary } from '@fluxion/core';
import { queryKey, type Query } from './query.js';
import { openStorage, refreshStorage, showStorageAfterDelete, type StorageContext } from './storage-session.js';

interface LocalCacheState {
  query: Query | null;
  dashboard: Dashboard | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
}

export interface LocalCacheContext extends StorageContext {
  source: StorageContext['source'] & {
    localCache(): Promise<LocalCacheSummary>;
    turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
    saveRange(query: Query): Promise<LocalCacheCoverage>;
    dashboard(query: Query, refresh: boolean): Promise<Dashboard>;
    deleteRepository(name: string): Promise<LocalCacheStorage>;
    deleteAll(): Promise<LocalCacheStorage>;
  };
  store: { getState(): LocalCacheState; update(change: Partial<LocalCacheState>): void };
  cache: Map<string, Dashboard>;
}

export function showLocalCacheSummary({ source, store }: LocalCacheContext, summary?: LocalCacheSummary): void {
  if (summary) store.update({ localCache: summary });
  else
    source.localCache().then(
      (localCache) => store.update({ localCache }),
      () => undefined,
    );
}

function showCoverage(context: LocalCacheContext, query: Query, localCache: LocalCacheCoverage): void {
  const key = queryKey(query);
  const saved = context.cache.get(key);
  if (saved) context.cache.set(key, { ...saved, localCache });
  const { dashboard, query: shown } = context.store.getState();
  if (dashboard && shown && queryKey(shown) === key) context.store.update({ dashboard: { ...dashboard, localCache } });
}

function afterDelete(context: LocalCacheContext, deleting: Promise<LocalCacheStorage>): void {
  showStorageAfterDelete(context, deleting, () => {
    context.cache.clear();
    showFreshCoverage(context);
  });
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

export function storageActions(context: LocalCacheContext) {
  return {
    openStorage: () => openStorage(context),
    closeStorage: () => context.store.update({ storageOpen: false, storage: null }),
    deleteRepository: (name: string) => afterDelete(context, context.source.deleteRepository(name)),
    deleteAll: () => afterDelete(context, context.source.deleteAll()),
  };
}
