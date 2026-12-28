import type { LocalCacheStorage, LocalCacheSummary } from '@fluxion/pull-requests';

export interface StorageState {
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
  localCache: LocalCacheSummary | null;
  localCacheError: string | null;
}

export interface StorageRefreshContext {
  source: { storage(): Promise<LocalCacheStorage> };
  store: { getState(): StorageState; update(change: Partial<StorageState>): void };
}

export interface StorageContext extends StorageRefreshContext {
  source: StorageRefreshContext['source'] & {
    deleteRepository(name: string): Promise<LocalCacheStorage>;
    deleteAll(): Promise<LocalCacheStorage>;
  };
}

function summaryOf({ autoSave, bytes }: LocalCacheStorage): LocalCacheSummary {
  return { autoSave, bytes };
}

export function refreshStorage({ source, store }: StorageRefreshContext): void {
  if (!store.getState().storageOpen) return;
  source.storage().then(
    (storage) => store.update({ storage }),
    () => undefined,
  );
}

function openStorage({ source, store }: StorageContext): void {
  store.update({ storageOpen: true, storage: null, localCacheError: null });
  source.storage().then(
    (storage) => store.getState().storageOpen && store.update({ storage }),
    (error: Error) => store.update({ localCacheError: error.message }),
  );
}

function showStorageAfterDelete(
  { store }: StorageContext,
  deleting: Promise<LocalCacheStorage>,
  onDeleted: () => void,
): void {
  store.update({ localCacheError: null });
  deleting.then(
    (storage) => {
      store.update({ storage, localCache: summaryOf(storage) });
      onDeleted();
    },
    (error: Error) => store.update({ localCacheError: error.message }),
  );
}

export function storageActions(context: StorageContext, onDeleted: () => void) {
  const { source, store } = context;
  return {
    openStorage: () => openStorage(context),
    closeStorage: () => store.update({ storageOpen: false, storage: null }),
    deleteRepository: (name: string) => showStorageAfterDelete(context, source.deleteRepository(name), onDeleted),
    deleteAll: () => showStorageAfterDelete(context, source.deleteAll(), onDeleted),
  };
}
