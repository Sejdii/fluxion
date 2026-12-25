import type {
  Dashboard,
  DashboardProgress,
  GitDashboard,
  GroupAvailability,
  LocalCacheCoverage,
  LocalCacheStorage,
  LocalCacheSummary,
  RepositoryOption,
  ShownSprint,
} from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { calendarToday, calendarZone } from './calendar-today.js';
import { loadSettings, rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import { defaultQuery, queryKey, type Query } from './query.js';
import { preselectedRepositories } from './repositories.js';
import { createStore, createTickets, type Store, type Ticket } from './session-store.js';
import { afterDelete, saveRange, showLocalCacheSummary, turnAutoSave } from './local-cache-session.js';
import { openGitHistory } from './git-history-session.js';
import { openStorage } from './storage-session.js';
import { afterSprint, saveSprint } from './sprint-session.js';
import { agentActions, NO_AGENTS, type AgentActions, type AgentSource, type AgentState } from './agent-session.js';

export interface DashboardState extends Pick<AgentState, 'agents' | 'agentsError' | 'agentModeError' | 'agentsOpen'> {
  options: RepositoryOption[];
  serverTimeZone: string | null;
  groups: GroupAvailability[];
  activeGroup: string | null;
  cancelled: boolean;
  query: Query | null;
  dashboard: Dashboard | null;
  gitDashboard: GitDashboard | null;
  error: string | null;
  loading: boolean;
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
  sprint: ShownSprint | null;
  sprintError: string | null;
}

export interface DashboardActions extends AgentActions {
  apply(query: Query): void;
  openGroup(id: string): void;
  refresh(): void;
  retry(): void;
  cancel(): void;
  saveRange(): void;
  turnAutoSave(on: boolean): void;
  openStorage(): void;
  closeStorage(): void;
  deleteRepository(name: string): void;
  deleteAll(): void;
  saveSprint(start: string, end: string): void;
}

export interface DashboardSource extends AgentSource {
  repositories(): Promise<RepositoryOption[]>;
  timeZone(): Promise<string | null>;
  sprint(timeZone?: string): Promise<ShownSprint | null>;
  saveSprint(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
  groups(repos: string[], refresh: boolean): Promise<GroupAvailability[]>;
  count(query: Query): Promise<number>;
  dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard>;
  gitDashboard(query: Query, options?: LoadOptions): Promise<GitDashboard>;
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
  activeGroup: null,
  cancelled: false,
  query: null,
  dashboard: null,
  gitDashboard: null,
  error: null,
  loading: true,
  pullRequestCount: null,
  progress: null,
  localCache: null,
  saving: false,
  localCacheError: null,
  storageOpen: false,
  storage: null,
  sprint: null,
  sprintError: null,
  ...NO_AGENTS,
};
export const PULL_REQUESTS = 'pr';
export { GIT_HISTORY } from './git-history-session.js';
import { GIT_HISTORY } from './git-history-session.js';
const LOADING = { loading: true, error: null, cancelled: false, pullRequestCount: null, progress: null };
const CANCELLED_MESSAGE = 'Loading cancelled.';

interface Context extends Environment {
  store: Store<DashboardState> & { getState(): DashboardState };
  tickets: ReturnType<typeof createTickets>;
  cache: Map<string, Dashboard>;
  gitCache: Map<string, GitDashboard>;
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

function groupsKey({ repos }: Query): string {
  return [...repos].sort().join(',');
}

function openPullRequests(context: Context, query: Query, refresh: boolean, ticket: Ticket<DashboardState>): void {
  const known = !refresh && context.cache.has(queryKey(query));
  if (!known)
    context.source.count(query).then(
      (pullRequestCount) => ticket.apply({ pullRequestCount }),
      () => undefined,
    );
  const onProgress = (progress: DashboardProgress) => ticket.apply({ progress });
  resolveDashboard(context, query, refresh, { signal: ticket.signal, onProgress }).then(
    (dashboard) => {
      if (!ticket.isCurrent()) return;
      rememberSettings(context.storage, query);
      const shown = withServerSettings(query, dashboard);
      context.cache.set(queryKey(shown), dashboard);
      ticket.apply({ loading: false, dashboard, query: shown });
      showLocalCacheSummary(context);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

const OPENERS: Record<string, typeof openPullRequests> = {
  [PULL_REQUESTS]: openPullRequests,
  [GIT_HISTORY]: (context, query, refresh, ticket) => openGitHistory(context, query, refresh, ticket),
};

function openGroup(context: Context, group: GroupAvailability, refresh: boolean, ticket: Ticket<DashboardState>) {
  const { query } = context.store.getState();
  const opener = OPENERS[group.id];
  if (!query || !opener) return ticket.apply({ loading: false });
  ticket.apply({ activeGroup: group.id });
  opener(context, query, refresh, ticket);
}

function afterGroups(context: Context, query: Query, refresh: boolean, ticket: Ticket<DashboardState>): void {
  const groups = context.groupsCache.get(groupsKey(query)) ?? [];
  ticket.apply({ groups });
  const { activeGroup } = context.store.getState();
  const active = groups.find((group) => group.id === activeGroup);
  if (active?.available) return openGroup(context, active, refresh, ticket);
  if (active) return ticket.apply({ loading: false, error: active.reason ?? `${active.label} is unavailable` });
  const available = groups.filter((group) => group.available);
  const [only] = available;
  if (only && available.length === 1) return openGroup(context, only, refresh, ticket);
  ticket.apply({ loading: false });
}

function load(context: Context, query: Query, refresh: boolean): void {
  context.store.update({ query, ...LOADING, sprintError: null });
  const ticket = context.tickets.next();
  if (query.period !== 'sprint') return loadGroups(context, query, refresh, ticket);
  afterSprint(context, query, ticket, () => loadGroups(context, query, refresh, ticket));
}

function loadGroups(context: Context, query: Query, refresh: boolean, ticket: Ticket<DashboardState>): void {
  const key = groupsKey(query);
  if (!refresh && context.groupsCache.has(key)) return afterGroups(context, query, refresh, ticket);
  context.source.groups(query.repos, refresh).then(
    (groups) => {
      context.groupsCache.set(key, groups);
      if (ticket.isCurrent()) afterGroups(context, query, refresh, ticket);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

function openChosen(context: Context, id: string): void {
  const { groups, query } = context.store.getState();
  const group = groups.find((candidate) => candidate.id === id);
  if (!query || !group?.available) return;
  context.store.update(LOADING);
  openGroup(context, group, false, context.tickets.next());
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
    openGroup: (id: string) => openChosen(context, id),
    refresh() {
      context.cache.clear();
      context.gitCache.clear();
      context.groupsCache.clear();
      const { query } = context.store.getState();
      if (query) load(context, query, true);
    },
    retry() {
      const { query, groups, activeGroup } = context.store.getState();
      if (!query) return void start(context);
      const chosen = groups.find((group) => group.id === activeGroup);
      const unavailable = chosen ? !chosen.available : groups.length > 0 && groups.every((group) => !group.available);
      load(context, query, unavailable);
    },
    cancel() {
      context.tickets.drop();
      const { activeGroup } = context.store.getState();
      context.store.update(
        activeGroup ? { loading: false, cancelled: true } : { loading: false, error: CANCELLED_MESSAGE },
      );
    },
  };
}

export function createLoadSession(environment: Environment): LoadSession {
  const store = createStore(INITIAL);
  const tickets = createTickets(store);
  const context: Context = {
    ...environment,
    store,
    tickets,
    cache: new Map(),
    gitCache: new Map(),
    groupsCache: new Map(),
  };
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    start: () => void start(context),
    ...loadActions(context),
    saveRange: () => saveRange(context),
    saveSprint: (start, end) => saveSprint(context, start, end, (query) => load(context, query, false)),
    turnAutoSave: (on) => turnAutoSave(context, on),
    ...storageActions(context),
    ...agentActions({ ...context, restart: (query) => load(context, query, false) }),
  };
}
