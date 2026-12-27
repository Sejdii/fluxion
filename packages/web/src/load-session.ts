import type { ProductSession, ProductWeb, SessionHost } from '@fluxion/insight/web';
import type { RepositoryOption } from '@fluxion/workspace';
import { agentActions } from './agent-session.js';
import { calendarToday, calendarZone } from './calendar-today.js';
import { INITIAL, type DashboardSource, type DashboardState, type LoadSession } from './dashboard-state.js';
import { loadSettings, type SettingsStorage } from './dashboard-settings.js';
import { createGroupLoader, type GroupLoader } from './group-loader.js';
import { createGroupSession } from './group-session.js';
import type { ForgetsResults } from './loader.js';
import { defaultQuery, queryString, type Query } from './query.js';
import { preselectedRepositories } from './repositories.js';
import { createStore, createTickets, type Store } from './session-store.js';
import { saveSprint } from './sprint-session.js';
import { zoomActions } from './zoom-session.js';

interface Environment {
  source: DashboardSource;
  products?: readonly ProductWeb[];
  storage: SettingsStorage | undefined;
  today(): Date;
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

function hostOf(context: Context, loader: () => GroupLoader): SessionHost {
  return {
    forget: () => loader().forget(),
    asked() {
      const { query } = context.store.getState();
      if (!query) return null;
      return {
        queryString: queryString(loader().asked(query), false),
        fresh: () => loader().fresh(query),
        update: (change) => loader().update(query, change),
      };
    },
  };
}

function createLoaders(context: Context) {
  const loaders = new Map<string, GroupLoader>();
  const sessions = new Map<string, ProductSession>();
  const loaderFor = (group: string): GroupLoader => {
    const loader = loaders.get(group) ?? createGroupLoader(context, group, sessions.get(group));
    loaders.set(group, loader);
    return loader;
  };
  for (const { groupId, session } of context.products ?? []) {
    if (session) sessions.set(groupId, session(hostOf(context, () => loaderFor(groupId))));
  }
  return { loaderFor, sessions, results: { forget: () => loaders.forEach((loader) => loader.forget()) } };
}

export function createLoadSession(environment: Environment): LoadSession {
  const store = createStore(INITIAL);
  const context: Context = { ...environment, store, tickets: createTickets(store) };
  const { loaderFor, sessions, results } = createLoaders(context);
  const groups = createGroupSession({ ...context, loaderFor });
  const reload = (query: Query) => groups.load(query, false);
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    products: environment.products ?? [],
    productSessions: sessions,
    ...loadActions(context, groups, results),
    ...zoomActions(context, reload),
    saveSprint: (start, end) => saveSprint({ ...context, results }, start, end, reload),
    ...agentActions({ ...context, results, loaderFor, restart: reload }),
  };
}
