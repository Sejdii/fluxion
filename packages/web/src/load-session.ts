import type { Dashboard, DashboardProgress, RepositoryOption } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { calendarToday, calendarZone } from './calendar-today.js';
import { loadSettings, rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import { defaultQuery, queryKey, startingQuery, type Query } from './query.js';
import { preselectedRepositories } from './repositories.js';

export interface DashboardState {
  options: RepositoryOption[];
  serverTimeZone: string | null;
  query: Query | null;
  dashboard: Dashboard | null;
  error: string | null;
  loading: boolean;
  notice: string | null;
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
}

export interface DashboardActions {
  apply(query: Query): void;
  refresh(): void;
  retry(): void;
  cancel(): void;
}

export interface DashboardSource {
  repositories(): Promise<RepositoryOption[]>;
  timeZone(): Promise<string | null>;
  count(query: Query): Promise<number>;
  dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard>;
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

const INITIAL: DashboardState = { options: [], serverTimeZone: null, query: null, dashboard: null, error: null, loading: true, notice: null, pullRequestCount: null, progress: null };
const CANCELLED_MESSAGE = 'Loading cancelled.';

function createStore() {
  let state = INITIAL;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    update(change: Partial<DashboardState>) {
      state = { ...state, ...change };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

type Store = ReturnType<typeof createStore>;

interface Ticket {
  signal: AbortSignal;
  isCurrent(): boolean;
  apply(change: Partial<DashboardState>): void;
}

function createTickets(store: Store) {
  let latest = 0;
  let running = new AbortController();
  const drop = () => {
    latest += 1;
    running.abort();
  };
  const next = (): Ticket => {
    drop();
    running = new AbortController();
    const ticket = latest;
    const isCurrent = () => ticket === latest;
    return { signal: running.signal, isCurrent, apply: (change) => void (isCurrent() && store.update(change)) };
  };
  return { next, drop };
}

interface Context extends Environment {
  store: Store;
  tickets: ReturnType<typeof createTickets>;
  cache: Map<string, Dashboard>;
}

async function resolveDashboard({ source, cache }: Context, query: Query, refresh: boolean, options: LoadOptions): Promise<Dashboard> {
  const key = queryKey(query);
  const cached = refresh ? undefined : cache.get(key);
  if (cached) return cached;
  const dashboard = await source.dashboard(query, refresh, options);
  cache.set(key, dashboard);
  return dashboard;
}

function load(context: Context, query: Query, refresh: boolean): void {
  context.store.update({ query, loading: true, error: null, pullRequestCount: null, progress: null });
  const ticket = context.tickets.next();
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
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

async function firstQuery({ source, storage, today }: Context, options: RepositoryOption[], serverTimeZone: string | null) {
  const settings = loadSettings(storage);
  const day = calendarToday(today(), calendarZone(settings.workSchedule, serverTimeZone));
  const repos = preselectedRepositories(options);
  const count = await source.count({ ...defaultQuery(repos, day), ...settings }).catch(() => null);
  const { query, notice } = startingQuery(repos, day, count, settings.largeLoadThreshold);
  return { query: { ...query, ...settings }, notice };
}

async function start(context: Context): Promise<void> {
  context.store.update({ loading: true, error: null });
  const ticket = context.tickets.next();
  try {
    const [options, serverTimeZone] = await Promise.all([context.source.repositories(), context.source.timeZone()]);
    const { query, notice } = await firstQuery(context, options, serverTimeZone);
    if (!ticket.isCurrent()) return;
    ticket.apply({ options, serverTimeZone, notice });
    load(context, query, false);
  } catch (error) {
    ticket.apply({ loading: false, error: (error as Error).message });
  }
}

export function createLoadSession(environment: Environment): LoadSession {
  const store = createStore();
  const context: Context = { ...environment, store, tickets: createTickets(store), cache: new Map() };
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    start: () => void start(context),
    apply(query) {
      store.update({ notice: null });
      load(context, query, false);
    },
    refresh() {
      context.cache.clear();
      const { query } = store.getState();
      if (query) load(context, query, true);
    },
    retry() {
      const { query } = store.getState();
      if (query) load(context, query, false);
      else void start(context);
    },
    cancel() {
      context.tickets.drop();
      store.update({ loading: false, error: CANCELLED_MESSAGE });
    },
  };
}
