import type { AgentEntry } from '@fluxion/people';
import type { ForgetsResults, GroupResults, ReloadsInPlace } from '#src/loader.ts';
import type { Query } from '#src/query.ts';
import type { Ticket } from '#src/session-store.ts';

export interface AgentState {
  query: Query | null;
  loading: boolean;
  results: GroupResults;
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

export interface AgentContext {
  source: AgentSource;
  store: { getState(): AgentState; update(change: Partial<AgentState>): void };
  tickets: { next(): Ticket<AgentState> };
  results: ForgetsResults;
  loaderFor(group: string): ReloadsInPlace;
  restart(query: Query): void;
}

type ErrorSlot = 'agentsError' | 'agentModeError';

const lastLoaded = new WeakMap<Query, Query | null>();

function reloadInPlace(context: AgentContext, query: Query, errorSlot: ErrorSlot): void {
  const { activeGroup } = context.store.getState();
  if (!activeGroup) return;
  const shown = context.store.getState().query;
  const previous = (shown && lastLoaded.get(shown)) || shown;
  lastLoaded.set(query, previous);
  context.store.update({ query });
  const ticket = context.tickets.next();
  context
    .loaderFor(activeGroup)
    .reload(query, { signal: ticket.signal })
    .then(
      (result) => {
        lastLoaded.delete(query);
        const results = { ...context.store.getState().results, [activeGroup]: result };
        ticket.apply({ results, agentsError: null, agentModeError: null });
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
    context.results.forget();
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
      if (!query || !activeGroup) return;
      const choices = { ...query.onlyAuthor, [activeGroup]: onlyAuthor };
      reloadInPlace(context, { ...query, onlyAuthor: choices }, 'agentModeError');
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
