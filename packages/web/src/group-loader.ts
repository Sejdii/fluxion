import type { DashboardProgress, GroupResult } from '@fluxion/insight';
import type { LocalCacheCoverage } from '@fluxion/pull-requests';
import type { LoadOptions } from './api.ts';
import { panelOfKind } from './panel-of-kind.ts';
import { rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.ts';
import type { ForgetsResults, HookContext, LoaderHooks, OpeningState, OpensGroup, ReloadsInPlace } from './loader.ts';
import { groupQueryOf, queryKey, type GroupQuery, type Query } from './query.ts';
import type { Ticket } from './session-store.ts';
import { settledView } from './zoom-session.ts';

export interface LoaderContext {
  source: HookContext['source'] & {
    result(group: string, query: GroupQuery, refresh: boolean, options?: LoadOptions): Promise<GroupResult>;
  };
  storage: SettingsStorage | undefined;
  store: HookContext['store'] & { getState(): OpeningState; update(change: Partial<OpeningState>): void };
}

export interface GroupLoader extends OpensGroup, ForgetsResults, ReloadsInPlace {
  asked(query: Query): GroupQuery;
  fresh(query: Query): Promise<GroupResult>;
  updateCoverage(query: Query, localCache: LocalCacheCoverage): void;
}

interface Group {
  context: LoaderContext;
  id: string;
  hooks: LoaderHooks;
  cache: Map<string, GroupResult>;
}

interface Opening {
  query: Query;
  refresh: boolean;
  ticket: Ticket<OpeningState>;
}

function askedOf({ context, id }: Group, query: Query): GroupQuery {
  const listed = context.store.getState().groups.find((group) => group.id === id);
  return groupQueryOf(query, { id, includeAgents: listed?.options.includes('includeAgents') ?? false });
}

async function resolve(group: Group, query: Query, { refresh, ...options }: LoadOptions & { refresh: boolean }) {
  const asked = askedOf(group, query);
  const key = queryKey(asked);
  const cached = refresh ? undefined : group.cache.get(key);
  if (cached) return cached;
  const result = await group.context.source.result(group.id, asked, refresh, options);
  if (!query.fitPeriod || !panelOfKind(result.panels, 'local-cache')) group.cache.set(key, result);
  return result;
}

function show(group: Group, result: GroupResult, { query, ticket }: Opening): void {
  if (!ticket.isCurrent()) return;
  const { context, id, hooks, cache } = group;
  rememberSettings(context.storage, query);
  const view = settledView(context, query, withServerSettings(query, result), result);
  cache.set(queryKey(askedOf(group, view.query)), result);
  const results = { ...context.store.getState().results, [id]: result };
  ticket.apply({ loading: false, results, ...view });
  hooks.loaded?.(context);
}

function open(group: Group, opening: Opening): void {
  const { query, refresh, ticket } = opening;
  const asked = askedOf(group, query);
  if (refresh || !group.cache.has(queryKey(asked))) group.hooks.fetching?.(group.context, asked, ticket);
  const onProgress = (progress: DashboardProgress) => ticket.apply({ progress });
  resolve(group, query, { refresh, signal: ticket.signal, onProgress }).then(
    (result) => show(group, result, opening),
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

async function reload(group: Group, query: Query, options: LoadOptions): Promise<GroupResult> {
  const asked = askedOf(group, query);
  const key = queryKey(asked);
  const result = group.cache.get(key) ?? (await group.context.source.result(group.id, asked, false, options));
  group.cache.set(key, result);
  return result;
}

function withCoverage(result: GroupResult, coverage: LocalCacheCoverage): GroupResult {
  const panels = result.panels?.map((panel) => (panel.kind === 'local-cache' ? { ...panel, coverage } : panel));
  return panels ? { ...result, panels } : result;
}

function updateCoverage(group: Group, query: Query, coverage: LocalCacheCoverage): void {
  const { context, id, cache } = group;
  const key = queryKey(askedOf(group, query));
  const saved = cache.get(key);
  if (saved) cache.set(key, withCoverage(saved, coverage));
  const { query: shown, results } = context.store.getState();
  const result = results[id];
  if (result && shown && queryKey(askedOf(group, shown)) === key)
    context.store.update({ results: { ...results, [id]: withCoverage(result, coverage) } });
}

export function createGroupLoader(context: LoaderContext, id: string, hooks: LoaderHooks = {}): GroupLoader {
  const group: Group = { context, id, hooks, cache: new Map() };
  return {
    open: (query, refresh, ticket) => open(group, { query, refresh, ticket }),
    forget: () => group.cache.clear(),
    reload: (query, options) => reload(group, query, options),
    asked: (query) => askedOf(group, query),
    fresh: (query) => context.source.result(id, askedOf(group, query), false),
    updateCoverage: (query, coverage) => updateCoverage(group, query, coverage),
  };
}
