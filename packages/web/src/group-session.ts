import type { GroupAvailability } from '@fluxion/core';
import type { OpeningState, OpensGroup } from './loader.js';
import type { Query } from './query.js';
import type { Ticket } from './session-store.js';
import { afterSprint, type SprintGateContext, type SprintState } from './sprint-session.js';

interface GroupState extends OpeningState, SprintState {
  cancelled: boolean;
  groups: GroupAvailability[];
  activeGroup: string | null;
}

export interface GroupContext {
  source: SprintGateContext['source'] & {
    groups(repos: string[], refresh: boolean): Promise<GroupAvailability[]>;
  };
  store: { getState(): GroupState; update(change: Partial<GroupState>): void };
  tickets: { next(): Ticket<GroupState> };
  loaders: ReadonlyMap<string, OpensGroup>;
}

interface Request {
  query: Query;
  refresh: boolean;
  ticket: Ticket<GroupState>;
}

type Availability = Map<string, GroupAvailability[]>;

const LOADING = { loading: true, error: null, cancelled: false, pullRequestCount: null, progress: null };

function groupsKey({ repos }: Query): string {
  return [...repos].sort().join(',');
}

function openGroup(context: GroupContext, group: GroupAvailability, { refresh, ticket }: Omit<Request, 'query'>) {
  const { query } = context.store.getState();
  const loader = context.loaders.get(group.id);
  if (!query || !loader) return ticket.apply({ loading: false });
  ticket.apply({ activeGroup: group.id });
  loader.open(query, refresh, ticket);
}

function afterGroups(context: GroupContext, groups: GroupAvailability[], request: Request): void {
  const { ticket } = request;
  ticket.apply({ groups });
  const { activeGroup } = context.store.getState();
  const active = groups.find((group) => group.id === activeGroup);
  if (active?.available) return openGroup(context, active, request);
  if (active) return ticket.apply({ loading: false, error: active.reason ?? `${active.label} is unavailable` });
  const available = groups.filter((group) => group.available);
  const [only] = available;
  if (only && available.length === 1) return openGroup(context, only, request);
  ticket.apply({ loading: false });
}

function loadGroups(context: GroupContext, availability: Availability, request: Request): void {
  const { query, refresh, ticket } = request;
  const key = groupsKey(query);
  const known = refresh ? undefined : availability.get(key);
  if (known) return afterGroups(context, known, request);
  context.source.groups(query.repos, refresh).then(
    (groups) => {
      availability.set(key, groups);
      if (ticket.isCurrent()) afterGroups(context, groups, request);
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

function load(context: GroupContext, availability: Availability, query: Query, refresh: boolean): void {
  context.store.update({ query, ...LOADING, sprintError: null });
  const request = { query, refresh, ticket: context.tickets.next() };
  if (query.period !== 'sprint') return loadGroups(context, availability, request);
  afterSprint(context, query, request.ticket, () => loadGroups(context, availability, request));
}

function openChosen(context: GroupContext, id: string): void {
  const { groups, query } = context.store.getState();
  const group = groups.find((candidate) => candidate.id === id);
  if (!query || !group?.available) return;
  context.store.update(LOADING);
  openGroup(context, group, { refresh: false, ticket: context.tickets.next() });
}

export function createGroupSession(context: GroupContext) {
  const availability: Availability = new Map();
  return {
    load: (query: Query, refresh: boolean) => load(context, availability, query, refresh),
    open: (id: string) => openChosen(context, id),
    forgetAvailability: () => availability.clear(),
  };
}
