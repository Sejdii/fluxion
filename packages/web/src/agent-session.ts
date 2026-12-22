import type { AgentEntry, Dashboard } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { queryKey, type Query } from './query.js';
import type { Ticket } from './session-store.js';

export interface AgentState {
  query: Query | null;
  loading: boolean;
  dashboard: Dashboard | null;
  agents: AgentEntry[] | null;
  agentsError: string | null;
}

export interface AgentSource {
  agents(): Promise<AgentEntry[]>;
  addAgent(entry: string): Promise<AgentEntry[]>;
  removeAgent(entry: string): Promise<AgentEntry[]>;
  resetAgents(): Promise<AgentEntry[]>;
}

export interface AgentActions {
  chooseAgentMode(onlyAuthor: boolean): void;
  showAgents(): void;
  addAgent(entry: string): void;
  removeAgent(entry: string): void;
  resetAgents(): void;
}

export interface AgentContext {
  source: AgentSource & { dashboard(query: Query, refresh: boolean, options?: LoadOptions): Promise<Dashboard> };
  store: { getState(): AgentState; update(change: Partial<AgentState>): void };
  tickets: { next(): Ticket<AgentState> };
  cache: Map<string, Dashboard>;
  restart(query: Query): void;
}

function reloadInPlace({ source, cache, tickets }: AgentContext, query: Query): void {
  const ticket = tickets.next();
  const key = queryKey(query);
  const cached = cache.get(key);
  const loading = cached ? Promise.resolve(cached) : source.dashboard(query, false, { signal: ticket.signal });
  loading.then(
    (dashboard) => {
      if (!ticket.isCurrent()) return;
      cache.set(key, dashboard);
      ticket.apply({ dashboard, query, agentsError: null });
    },
    (error: Error) => ticket.apply({ agentsError: error.message }),
  );
}

function fail({ store }: AgentContext): (error: Error) => void {
  return (error) => store.update({ agentsError: error.message });
}

function change(context: AgentContext, changed: Promise<AgentEntry[]>): void {
  changed.then((agents) => {
    context.cache.clear();
    context.store.update({ agents, agentsError: null });
    const { query, loading } = context.store.getState();
    if (!query) return;
    if (loading) context.restart(query);
    else reloadInPlace(context, query);
  }, fail(context));
}

export function agentActions(context: AgentContext): AgentActions {
  const { source, store } = context;
  return {
    chooseAgentMode(onlyAuthor) {
      const { query } = store.getState();
      if (query) reloadInPlace(context, { ...query, onlyAuthor });
    },
    showAgents: () => void source.agents().then((agents) => store.update({ agents }), fail(context)),
    addAgent: (entry) => change(context, source.addAgent(entry)),
    removeAgent: (entry) => change(context, source.removeAgent(entry)),
    resetAgents: () => change(context, source.resetAgents()),
  };
}
