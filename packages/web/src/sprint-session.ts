import type { ShownSprint } from '@fluxion/insight';
import type { ForgetsResults, GroupResults } from '#src/loader.ts';
import type { Query } from '#src/query.ts';
import type { Ticket } from '#src/session-store.ts';

export interface SprintState {
  query: Query | null;
  serverTimeZone: string | null;
  loading: boolean;
  error: string | null;
  sprint: ShownSprint | null;
  sprintError: string | null;
  results: GroupResults;
}

export interface SprintGateContext {
  source: {
    sprint(timeZone?: string): Promise<ShownSprint | null>;
    saveSprint(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
  };
  store: { getState(): SprintState; update(change: Partial<SprintState>): void };
}

export interface SprintContext extends SprintGateContext {
  results: ForgetsResults;
}

function zoneOf({ store }: SprintGateContext, query: Query): string | undefined {
  const { workSchedule } = query;
  if (typeof workSchedule === 'object') return workSchedule.timeZone;
  return store.getState().serverTimeZone ?? undefined;
}

export function afterSprint(
  context: SprintGateContext,
  query: Query,
  ticket: Ticket<SprintState>,
  proceed: () => void,
): void {
  context.source.sprint(zoneOf(context, query)).then(
    (sprint) => {
      if (!ticket.isCurrent()) return;
      if (sprint) {
        ticket.apply({ sprint });
        return proceed();
      }
      ticket.apply({ loading: false, sprint: null, results: {} });
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

export function saveSprint(context: SprintContext, start: string, end: string, reload: (query: Query) => void): void {
  const { query } = context.store.getState();
  if (!query) return;
  context.source.saveSprint(start, end, zoneOf(context, query)).then(
    (sprint) => {
      context.results.forget();
      context.store.update({ sprint, sprintError: null });
      reload(query);
    },
    (error: Error) => context.store.update({ sprintError: error.message }),
  );
}
