import type { Dashboard, DashboardProgress, LocalCacheCoverage } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import type { Loader, OpeningState } from './loader.js';
import { showLocalCacheSummary, type SummaryContext } from './local-cache-session.js';
import { queryKey, type Query } from './query.js';
import type { Ticket } from './session-store.js';
import { settledView, type ZoomContext } from './zoom-session.js';

export const PULL_REQUESTS = 'pr';

export interface PullRequestContext {
  source: SummaryContext['source'] & {
    count(query: Query): Promise<number>;
    dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard>;
  };
  storage: SettingsStorage | undefined;
  store: ZoomContext['store'] & SummaryContext['store'];
}

export interface PullRequestLoader extends Loader {
  updateCoverage(query: Query, localCache: LocalCacheCoverage): void;
}

type DashboardCache = Map<string, Dashboard>;

async function resolveDashboard(
  { source }: PullRequestContext,
  cache: DashboardCache,
  query: Query,
  { refresh, ...options }: LoadOptions & { refresh: boolean },
): Promise<Dashboard> {
  const key = queryKey(query);
  const cached = refresh ? undefined : cache.get(key);
  if (cached) return cached;
  const dashboard = await source.dashboard(query, refresh, options);
  if (!query.fitPeriod) cache.set(key, dashboard);
  return dashboard;
}

function openPullRequests(
  context: PullRequestContext,
  cache: DashboardCache,
  query: Query,
  { refresh, ticket }: { refresh: boolean; ticket: Ticket<OpeningState> },
): void {
  const known = !refresh && cache.has(queryKey(query));
  if (!known)
    context.source.count(query).then(
      (pullRequestCount) => ticket.apply({ pullRequestCount }),
      () => undefined,
    );
  const onProgress = (progress: DashboardProgress) => ticket.apply({ progress });
  resolveDashboard(context, cache, query, { refresh, signal: ticket.signal, onProgress }).then(
    (dashboard) => {
      if (!ticket.isCurrent()) return;
      rememberSettings(context.storage, query);
      const shown = withServerSettings(query, dashboard);
      const view = settledView(context, query, shown, dashboard);
      cache.set(queryKey(view.query), dashboard);
      ticket.apply({ loading: false, dashboard, ...view });
      showLocalCacheSummary(context);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

async function reloadPullRequests(
  { source }: PullRequestContext,
  cache: DashboardCache,
  query: Query,
  options: LoadOptions,
): Promise<{ dashboard: Dashboard }> {
  const key = queryKey(query);
  const dashboard = cache.get(key) ?? (await source.dashboard(query, false, options));
  cache.set(key, dashboard);
  return { dashboard };
}

export function createPullRequestLoader(context: PullRequestContext): PullRequestLoader {
  const cache: DashboardCache = new Map();
  return {
    open: (query, refresh, ticket) => openPullRequests(context, cache, query, { refresh, ticket }),
    forget: () => cache.clear(),
    reload: (query, options) => reloadPullRequests(context, cache, query, options),
    onlyAuthorChange: (onlyAuthor) => ({ onlyAuthor }),
    updateCoverage(query, localCache) {
      const key = queryKey(query);
      const saved = cache.get(key);
      if (saved) cache.set(key, { ...saved, localCache });
    },
  };
}
