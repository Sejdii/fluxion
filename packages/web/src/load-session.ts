import type { RepositoryOption } from '@fluxion/core';
import { agentActions } from './agent-session.js';
import { calendarToday, calendarZone } from './calendar-today.js';
import { INITIAL, type DashboardSource, type DashboardState, type LoadSession } from './dashboard-state.js';
import { loadSettings, type SettingsStorage } from './dashboard-settings.js';
import { GROUP_HOOKS } from './group-hooks.js';
import { createGroupLoader, type GroupLoader } from './group-loader.js';
import { createGroupSession } from './group-session.js';
import type { ForgetsResults, GroupHooks } from './loader.js';
import { afterDelete, saveRange, turnAutoSave } from './local-cache-session.js';
import { defaultQuery, type Query } from './query.js';
import { preselectedRepositories } from './repositories.js';
import { createStore, createTickets, type Store } from './session-store.js';
import { saveSprint } from './sprint-session.js';
import { storageActions } from './storage-session.js';
import { zoomActions } from './zoom-session.js';

interface Environment {
  source: DashboardSource;
  storage: SettingsStorage | undefined;
  today(): Date;
  hooks?: GroupHooks;
}

interface Context extends Environment {
  store: Store<DashboardState> & { getState(): DashboardState };
  tickets: ReturnType<typeof createTickets>;
}

type Groups = ReturnType<typeof createGroupSession>;

const CANCELLED_MESSAGE = 'Loading cancelled.';

function firstQuery({ storage, today }: Context, options: RepositoryOption[], serverTimeZone: string | null) {
  const settings = loadSettings(storage);
  const day = calendarToday(today(), calendarZone(settings.workSchedule, serverTimeZone));
  const repos = preselectedRepositories(options);
  return { ...defaultQuery(repos, day), ...settings };
}

async function start(context: Context, groups: Groups): Promise<void> {
  context.store.update({ loading: true, error: null });
  const ticket = context.tickets.next();
  try {
    const [options, serverTimeZone] = await Promise.all([context.source.repositories(), context.source.timeZone()]);
    const query = firstQuery(context, options, serverTimeZone);
    if (!ticket.isCurrent()) return;
    ticket.apply({ options, serverTimeZone });
    groups.load(query, false);
  } catch (error) {
    ticket.apply({ loading: false, error: (error as Error).message });
  }
}

function loadActions(context: Context, groups: Groups, results: ForgetsResults) {
  return {
    start: () => void start(context, groups),
    openGroup: groups.open,
    refresh() {
      results.forget();
      groups.forgetAvailability();
      const { query } = context.store.getState();
      if (query) groups.load(query, true);
    },
    retry() {
      const { query, groups: known, activeGroup } = context.store.getState();
      if (!query) return void start(context, groups);
      const chosen = known.find((group) => group.id === activeGroup);
      const unavailable = chosen ? !chosen.available : known.length > 0 && known.every((group) => !group.available);
      groups.load(query, unavailable);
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

function createLoaders(context: Context) {
  const hooks = context.hooks ?? GROUP_HOOKS;
  const loaders = new Map<string, GroupLoader>();
  const loaderFor = (group: string) => {
    const loader = loaders.get(group) ?? createGroupLoader(context, group, hooks[group]);
    loaders.set(group, loader);
    return loader;
  };
  const cachedGroup = Object.keys(hooks).find((group) => hooks[group]?.keepsLocalCache);
  return {
    loaderFor,
    cached: cachedGroup ? loaderFor(cachedGroup) : undefined,
    results: { forget: () => loaders.forEach((loader) => loader.forget()) },
  };
}

export function createLoadSession(environment: Environment): LoadSession {
  const store = createStore(INITIAL);
  const context: Context = { ...environment, store, tickets: createTickets(store) };
  const { loaderFor, cached, results } = createLoaders(context);
  const groups = createGroupSession({ ...context, loaderFor });
  const reload = (query: Query) => groups.load(query, false);
  const localCache = { ...context, cached };
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    ...loadActions(context, groups, results),
    ...zoomActions(context, reload),
    saveRange: () => saveRange(localCache),
    saveSprint: (start, end) => saveSprint({ ...context, results }, start, end, reload),
    turnAutoSave: (on) => turnAutoSave(localCache, on),
    ...storageActions(context, () => afterDelete(localCache)),
    ...agentActions({ ...context, results, loaderFor, restart: reload }),
  };
}
