import type { AgentEntry, Dashboard, GitDashboard } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { GIT_HISTORY, resolveGit, type GitContext } from './git-history-session.js';
import { queryKey, type Query } from './query.js';
import type { Ticket } from './session-store.js';

export interface AgentState {
  query: Query | null;
  loading: boolean;
  dashboard: Dashboard | null;
  gitDashboard: GitDashboard | null;
  activeGroup: string | null;
  agents: AgentEntry[] | null;
  agentsError: string | null;
  agentModeError: string | null;
  agentsOpen: boolean;
  cancelled: boolean;
  error: string | null;
}

export const NO_AGENTS = { agents: null, agentsError: null, agentModeError: null, agentsOpen: false };

export interface AgentSource {
  agents(): Promise<AgentEntry[]>;
  addAgent(entry: string): Promise<AgentEntry[]>;
  removeAgent(entry: string): Promise<AgentEntry[]>;
  resetAgents(): Promise<AgentEntry[]>;
}

export interface AgentActions {
  chooseAgentMode(onlyAuthor: boolean): void;
  chooseIncludeAgents(includeAgents: boolean): void;
  openAgents(): void;
  closeAgents(): void;
  addAgent(entry: string): void;
  removeAgent(entry: string): void;
  resetAgents(): void;
}

export interface AgentContext extends GitContext {
  source: AgentSource &
    GitContext['source'] & {
      dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard>;
    };
  store: { getState(): AgentState; update(change: Partial<AgentState>): void };
  tickets: { next(): Ticket<AgentState> };
  cache: Map<string, Dashboard>;
  restart(query: Query): void;
}

async function loadPullRequests(
  { source, cache }: AgentContext,
  query: Query,
  options: LoadOptions,
): Promise<Partial<AgentState>> {
  const key = queryKey(query);
  const dashboard = cache.get(key) ?? (await source.dashboard(query, false, options));
  cache.set(key, dashboard);
  return { dashboard };
}

async function loadGitHistory(context: AgentContext, query: Query, options: LoadOptions): Promise<Partial<AgentState>> {
  return { gitDashboard: await resolveGit(context, query, false, options) };
}

type ErrorSlot = 'agentsError' | 'agentModeError';

const lastLoaded = new WeakMap<Query, Query | null>();

function reloadInPlace(context: AgentContext, query: Query, errorSlot: ErrorSlot): void {
  const shown = context.store.getState().query;
  const previous = (shown && lastLoaded.get(shown)) || shown;
  lastLoaded.set(query, previous);
  context.store.update({ query });
  const ticket = context.tickets.next();
  const git = context.store.getState().activeGroup === GIT_HISTORY;
  const load = git ? loadGitHistory : loadPullRequests;
  load(context, query, { signal: ticket.signal }).then(
    (loaded) => {
      lastLoaded.delete(query);
      ticket.apply({ ...loaded, agentsError: null, agentModeError: null });
    },
    (error: Error) => ticket.apply({ query: previous, [errorSlot]: error.message }),
  );
}

function applyAgentChange(context: AgentContext, query: Query): void {
  const { loading, cancelled, error, activeGroup } = context.store.getState();
  if (loading) context.restart(query);
  else if (activeGroup && !cancelled && !error) reloadInPlace(context, query, 'agentsError');
  else context.store.update({ query });
}

function fail({ store }: AgentContext): (error: Error) => void {
  return (error) => store.update({ agentsError: error.message });
}

function change(context: AgentContext, changed: Promise<AgentEntry[]>): void {
  changed.then((agents) => {
    context.cache.clear();
    context.gitCache.clear();
    context.store.update({ agents, agentsError: null });
    const { query } = context.store.getState();
    if (query) applyAgentChange(context, query);
  }, fail(context));
}

export function agentActions(context: AgentContext): AgentActions {
  const { source, store } = context;
  return {
    chooseAgentMode(onlyAuthor) {
      const { query, activeGroup } = store.getState();
      const mode = activeGroup === GIT_HISTORY ? { gitOnlyAuthor: onlyAuthor } : { onlyAuthor };
      if (query) reloadInPlace(context, { ...query, ...mode }, 'agentModeError');
    },
    chooseIncludeAgents(includeAgents) {
      const { query } = store.getState();
      if (!query) return;
      store.update({ agentsError: null });
      applyAgentChange(context, { ...query, includeAgents });
    },
    openAgents() {
      store.update({ agentsOpen: true, agentsError: null });
      source.agents().then((agents) => store.update({ agents }), fail(context));
    },
    closeAgents: () => store.update({ agentsOpen: false }),
    addAgent: (entry) => change(context, source.addAgent(entry)),
    removeAgent: (entry) => change(context, source.removeAgent(entry)),
    resetAgents: () => change(context, source.resetAgents()),
  };
}
