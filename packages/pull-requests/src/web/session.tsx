import type { GroupResult, Panel } from '@fluxion/insight';
import type { ProductSession, SessionHost, StateStore, WebKit } from '@fluxion/insight/web';
import { useSyncExternalStore } from 'react';
import { afterDelete, saveRange, showLocalCacheSummary, turnAutoSave } from '#src/web/local-cache-session.ts';
import type { LocalCacheContext, LocalCacheState } from '#src/web/local-cache-session.ts';
import { LocalCacheStrip } from '#src/web/LocalCacheStrip.tsx';
import { panelOfKind } from '#src/web/panel-of-kind.ts';
import type { PullRequestsSource } from '#src/web/source.ts';
import { storageActions } from '#src/web/storage-session.ts';
import { StorageDrawer } from '#src/web/StorageDrawer.tsx';

const NOTHING_LOADED: LocalCacheState = {
  localCache: null,
  saving: false,
  localCacheError: null,
  storageOpen: false,
  storage: null,
};

export interface PullRequestsSession extends ProductSession {
  getState(): LocalCacheState;
  saveRange(): void;
  turnAutoSave(on: boolean): void;
  openStorage(): void;
  closeStorage(): void;
  deleteRepository(name: string): void;
  deleteAll(): void;
}

type Actions = Omit<PullRequestsSession, keyof ProductSession>;

function actionsOf(context: LocalCacheContext & { store: StateStore<LocalCacheState> }): Actions {
  return {
    getState: context.store.getState,
    saveRange: () => saveRange(context),
    turnAutoSave: (on) => turnAutoSave(context, on),
    ...storageActions(context, () => afterDelete(context)),
  };
}

type Store = StateStore<LocalCacheState>;

function useStore({ subscribe, getState }: Store): LocalCacheState {
  return useSyncExternalStore(subscribe, getState, getState);
}

function actionOf({ openStorage }: Actions) {
  return function Action() {
    return (
      <button type="button" className="link-button" onClick={openStorage}>
        Storage
      </button>
    );
  };
}

function overlayOf({ Drawer }: WebKit, store: Store, actions: Actions) {
  return function Overlay({ results }: { results: readonly GroupResult[] }) {
    const { storageOpen, storage, localCacheError } = useStore(store);
    if (!storageOpen) return null;
    const coverage = results
      .map((result) => panelOfKind(result.panels, 'local-cache'))
      .find((panel) => panel !== undefined)?.coverage;
    return (
      <StorageDrawer
        Drawer={Drawer}
        storage={storage}
        coverage={coverage ?? null}
        error={localCacheError}
        onClose={actions.closeStorage}
        onAutoSave={actions.turnAutoSave}
        onDeleteRepository={actions.deleteRepository}
        onDeleteAll={actions.deleteAll}
      />
    );
  };
}

function stripOf(store: Store, actions: Actions) {
  return function Strip({ panel }: { panel: Panel }) {
    const { localCache, saving, localCacheError } = useStore(store);
    const coverage = panelOfKind([panel], 'local-cache')?.coverage;
    if (!coverage) return null;
    return (
      <LocalCacheStrip
        coverage={coverage}
        summary={localCache}
        saving={saving}
        error={localCacheError}
        onSave={actions.saveRange}
        onAutoSave={actions.turnAutoSave}
      />
    );
  };
}

export function createPullRequestsSession(
  kit: WebKit,
  source: PullRequestsSource,
  host: SessionHost,
): PullRequestsSession {
  const store = kit.createStore(NOTHING_LOADED);
  const context = { source, host, store };
  const actions = actionsOf(context);
  return {
    ...actions,
    Action: actionOf(actions),
    Overlay: overlayOf(kit, store, actions),
    strips: { 'local-cache': stripOf(store, actions) },
    loadingCount: source.count,
    loaded: () => showLocalCacheSummary(context),
    mayChange: (result) => panelOfKind(result.panels, 'local-cache') !== undefined,
  };
}
