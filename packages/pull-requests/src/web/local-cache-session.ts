import type { GroupResult } from '@fluxion/insight';
import type { SessionHost } from '@fluxion/insight/web';
import type { LocalCacheCoverage, LocalCacheSummary } from '@fluxion/pull-requests';
import { panelOfKind } from '#src/web/panel-of-kind.ts';
import type { PullRequestsSource } from '#src/web/source.ts';
import { refreshStorage, type StorageState } from '#src/web/storage-session.ts';

export interface LocalCacheState extends StorageState {
  saving: boolean;
}

export interface LocalCacheContext {
  source: PullRequestsSource;
  host: SessionHost;
  store: { getState(): LocalCacheState; update(change: Partial<LocalCacheState>): void };
}

function withCoverage(coverage: LocalCacheCoverage) {
  return (result: GroupResult): GroupResult => {
    const panels = result.panels?.map((panel) => (panel.kind === 'local-cache' ? { ...panel, coverage } : panel));
    return panels ? { ...result, panels } : result;
  };
}

export function showLocalCacheSummary({ source, store }: LocalCacheContext): void {
  source.localCache().then(
    (localCache: LocalCacheSummary) => store.update({ localCache }),
    () => undefined,
  );
}

function showFreshCoverage({ host }: LocalCacheContext): void {
  const asked = host.asked();
  asked?.fresh().then(
    ({ panels }) => {
      const panel = panelOfKind(panels, 'local-cache');
      if (panel) asked.update(withCoverage(panel.coverage));
    },
    () => undefined,
  );
}

export function afterDelete(context: LocalCacheContext): void {
  context.host.forget();
  showFreshCoverage(context);
}

export function saveRange(context: LocalCacheContext): void {
  const { saving } = context.store.getState();
  const asked = context.host.asked();
  if (!asked || saving) return;
  context.store.update({ saving: true, localCacheError: null });
  context.source.saveRange(asked.queryString).then(
    (coverage) => {
      asked.update(withCoverage(coverage));
      context.store.update({ saving: false });
      showLocalCacheSummary(context);
      refreshStorage(context);
    },
    (error: Error) => context.store.update({ saving: false, localCacheError: error.message }),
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
