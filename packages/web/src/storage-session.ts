import type { LocalCacheStorage, LocalCacheSummary } from '@fluxion/core';

interface StorageState {
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
  localCache: LocalCacheSummary | null;
  localCacheError: string | null;
}

export interface StorageContext {
  source: { storage(): Promise<LocalCacheStorage> };
  store: { getState(): StorageState; update(change: Partial<StorageState>): void };
}

function summaryOf({ autoSave, bytes }: LocalCacheStorage): LocalCacheSummary {
  return { autoSave, bytes };
}

export function refreshStorage({ source, store }: StorageContext): void {
  if (!store.getState().storageOpen) return;
  source.storage().then(
    (storage) => store.update({ storage }),
    () => undefined,
  );
}

export function openStorage({ source, store }: StorageContext): void {
  store.update({ storageOpen: true, storage: null, localCacheError: null });
  source.storage().then(
    (storage) => store.getState().storageOpen && store.update({ storage }),
    (error: Error) => store.update({ localCacheError: error.message }),
  );
}

export function showStorageAfterDelete(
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
