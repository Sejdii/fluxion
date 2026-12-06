import type {
  Dashboard,
  DashboardProgress,
  GroupAvailability,
  LocalCacheCoverage,
  LocalCacheStorage,
  LocalCacheSummary,
  RepositoryOption,
} from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { calendarToday, calendarZone } from './calendar-today.js';
import { loadSettings, rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import { defaultQuery, queryKey, type Query } from './query.js';
import { preselectedRepositories } from './repositories.js';
import { createStore, createTickets, type Store, type Ticket } from './session-store.js';
import { openStorage, refreshStorage, showStorageAfterDelete } from './storage-session.js';

export interface DashboardState {
  options: RepositoryOption[];
  serverTimeZone: string | null;
  groups: GroupAvailability[];
  query: Query | null;
  dashboard: Dashboard | null;
  error: string | null;
  loading: boolean;
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
}

export interface DashboardActions {
  apply(query: Query): void;
  refresh(): void;
  retry(): void;
  cancel(): void;
  saveRange(): void;
  turnAutoSave(on: boolean): void;
  openStorage(): void;
  closeStorage(): void;
  deleteRepository(name: string): void;
  deleteAll(): void;
}

export interface DashboardSource {
  repositories(): Promise<RepositoryOption[]>;
  timeZone(): Promise<string | null>;
  groups(repos: string[], refresh: boolean): Promise<GroupAvailability[]>;
  count(query: Query): Promise<number>;
  dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard>;
  localCache(): Promise<LocalCacheSummary>;
  turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
  saveRange(query: Query): Promise<LocalCacheCoverage>;
  storage(): Promise<LocalCacheStorage>;
  deleteRepository(name: string): Promise<LocalCacheStorage>;
  deleteAll(): Promise<LocalCacheStorage>;
}

export interface LoadSession extends DashboardActions {
  start(): void;
  getState(): DashboardState;
  subscribe(listener: () => void): () => void;
}

interface Environment {
  source: DashboardSource;
  storage: SettingsStorage | undefined;
  today(): Date;
}

const INITIAL: DashboardState = {
  options: [],
  serverTimeZone: null,
  groups: [],
  query: null,
  dashboard: null,
  error: null,
  loading: true,
  pullRequestCount: null,
  progress: null,
  localCache: null,
  saving: false,
  localCacheError: null,
  storageOpen: false,
  storage: null,
};
const CANCELLED_MESSAGE = 'Loading cancelled.';

interface Context extends Environment {
  store: Store<DashboardState> & { getState(): DashboardState };
  tickets: ReturnType<typeof createTickets>;
  cache: Map<string, Dashboard>;
  groupsCache: Map<string, GroupAvailability[]>;
}

async function resolveDashboard(
  { source, cache }: Context,
  query: Query,
  refresh: boolean,
  options: LoadOptions,
): Promise<Dashboard> {
  const key = queryKey(query);
  const cached = refresh ? undefined : cache.get(key);
  if (cached) return cached;
  const dashboard = await source.dashboard(query, refresh, options);
  cache.set(key, dashboard);
  return dashboard;
}

function showLocalCacheSummary({ source, store }: Context, summary?: LocalCacheSummary): void {
  if (summary) store.update({ localCache: summary });
  else
    source.localCache().then(
      (localCache) => store.update({ localCache }),
      () => undefined,
    );
}

function showCoverage(context: Context, query: Query, localCache: LocalCacheCoverage): void {
  const key = queryKey(query);
  const saved = context.cache.get(key);
  if (saved) context.cache.set(key, { ...saved, localCache });
  const { dashboard, query: shown } = context.store.getState();
  if (dashboard && shown && queryKey(shown) === key) context.store.update({ dashboard: { ...dashboard, localCache } });
}

function afterDelete(context: Context, deleting: Promise<LocalCacheStorage>): void {
  showStorageAfterDelete(context, deleting, () => {
    context.cache.clear();
    showFreshCoverage(context);
  });
}

function saveRange(context: Context): void {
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

function showFreshCoverage(context: Context): void {
  const { query } = context.store.getState();
  if (!query) return;
  context.source.dashboard(query, false).then(
    ({ localCache }) => localCache && showCoverage(context, query, localCache),
    () => undefined,
  );
}

function turnAutoSave(context: Context, on: boolean): void {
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

function groupsKey({ repos }: Query): string {
  return [...repos].sort().join(',');
}

function openGroup(context: Context, query: Query, refresh: boolean, ticket: Ticket<DashboardState>): void {
  context.source.count(query).then(
    (pullRequestCount) => ticket.apply({ pullRequestCount }),
    () => undefined,
  );
  const onProgress = (progress: DashboardProgress) => ticket.apply({ progress });
  resolveDashboard(context, query, refresh, { signal: ticket.signal, onProgress }).then(
    (dashboard) => {
      if (!ticket.isCurrent()) return;
      rememberSettings(context.storage, query);
      ticket.apply({ loading: false, dashboard, query: withServerSettings(query, dashboard) });
      showLocalCacheSummary(context);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

function openFirstAvailable(context: Context, query: Query, refresh: boolean, ticket: Ticket<DashboardState>): void {
  const groups = context.groupsCache.get(groupsKey(query)) ?? [];
  ticket.apply({ groups });
  if (groups.some((group) => group.available)) return openGroup(context, query, refresh, ticket);
  const reasons = groups.map((group) => group.reason).filter(Boolean);
  ticket.apply({ loading: false, error: reasons.join('. ') || 'No metric group is available' });
}

function load(context: Context, query: Query, refresh: boolean): void {
  context.store.update({ query, loading: true, error: null, pullRequestCount: null, progress: null });
  const ticket = context.tickets.next();
  const key = groupsKey(query);
  if (!refresh && context.groupsCache.has(key)) return openFirstAvailable(context, query, refresh, ticket);
  context.source.groups(query.repos, refresh).then(
    (groups) => {
      context.groupsCache.set(key, groups);
      if (ticket.isCurrent()) openFirstAvailable(context, query, refresh, ticket);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

function firstQuery({ storage, today }: Context, options: RepositoryOption[], serverTimeZone: string | null) {
  const settings = loadSettings(storage);
  const day = calendarToday(today(), calendarZone(settings.workSchedule, serverTimeZone));
  const repos = preselectedRepositories(options);
  return { ...defaultQuery(repos, day), ...settings };
}

async function start(context: Context): Promise<void> {
  context.store.update({ loading: true, error: null });
  const ticket = context.tickets.next();
  try {
    const [options, serverTimeZone] = await Promise.all([context.source.repositories(), context.source.timeZone()]);
    const query = firstQuery(context, options, serverTimeZone);
    if (!ticket.isCurrent()) return;
    ticket.apply({ options, serverTimeZone });
    load(context, query, false);
  } catch (error) {
    ticket.apply({ loading: false, error: (error as Error).message });
  }
}

function storageActions(context: Context) {
  return {
    openStorage: () => openStorage(context),
    closeStorage: () => context.store.update({ storageOpen: false, storage: null }),
    deleteRepository: (name: string) => afterDelete(context, context.source.deleteRepository(name)),
    deleteAll: () => afterDelete(context, context.source.deleteAll()),
  };
}

function loadActions(context: Context) {
  return {
    apply: (query: Query) => load(context, query, false),
    refresh() {
      context.cache.clear();
      context.groupsCache.clear();
      const { query } = context.store.getState();
      if (query) load(context, query, true);
    },
    retry() {
      const { query, groups } = context.store.getState();
      if (!query) return void start(context);
      const unavailable = groups.length > 0 && groups.every((group) => !group.available);
      load(context, query, unavailable);
    },
    cancel() {
      context.tickets.drop();
      context.store.update({ loading: false, error: CANCELLED_MESSAGE });
    },
  };
}

export function createLoadSession(environment: Environment): LoadSession {
  const store = createStore(INITIAL);
  const tickets = createTickets(store);
  const context: Context = { ...environment, store, tickets, cache: new Map(), groupsCache: new Map() };
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    start: () => void start(context),
    ...loadActions(context),
    saveRange: () => saveRange(context),
    turnAutoSave: (on) => turnAutoSave(context, on),
    ...storageActions(context),
  };
}
