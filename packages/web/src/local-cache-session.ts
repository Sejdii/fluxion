import type { LocalCacheCoverage, LocalCacheStorage, LocalCacheSummary } from '@fluxion/pull-requests';
import type { GroupLoader } from './group-loader.js';
import type { HookContext } from './loader.js';
import { panelOfKind } from './panel-of-kind.js';
import type { GroupQuery, Query } from './query.js';
import { refreshStorage, type StorageRefreshContext } from './storage-session.js';

interface LocalCacheState {
  query: Query | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
}

export interface LocalCacheContext extends StorageRefreshContext {
  source: StorageRefreshContext['source'] &
    HookContext['source'] & {
      turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
      saveRange(query: GroupQuery): Promise<LocalCacheCoverage>;
    };
  store: { getState(): LocalCacheState; update(change: Partial<LocalCacheState>): void };
  localCacheLoader: Pick<GroupLoader, 'asked' | 'fresh' | 'forget' | 'updateCoverage'> | undefined;
}

export function showLocalCacheSummary({ source, store }: HookContext): void {
  source.localCache().then(
    (localCache) => store.update({ localCache }),
    () => undefined,
  );
}

export function afterDelete(context: LocalCacheContext): void {
  context.localCacheLoader?.forget();
  showFreshCoverage(context);
}

export function saveRange(context: LocalCacheContext): void {
  const { query, saving } = context.store.getState();
  const { localCacheLoader } = context;
  if (!query || !localCacheLoader || saving) return;
  context.store.update({ saving: true, localCacheError: null });
  context.source.saveRange(localCacheLoader.asked(query)).then(
    (localCache) => {
      localCacheLoader.updateCoverage(query, localCache);
      context.store.update({ saving: false });
      showLocalCacheSummary(context);
      refreshStorage(context);
    },
    (error: Error) => context.store.update({ saving: false, localCacheError: error.message }),
  );
}

function showFreshCoverage({ store, localCacheLoader }: LocalCacheContext): void {
  const { query } = store.getState();
  if (!query || !localCacheLoader) return;
  localCacheLoader.fresh(query).then(
    ({ panels }) => {
      const panel = panelOfKind(panels, 'local-cache');
      if (panel) localCacheLoader.updateCoverage(query, panel.coverage);
    },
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
