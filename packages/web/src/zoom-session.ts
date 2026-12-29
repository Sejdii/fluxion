import type { QueryPeriod } from '@fluxion/insight';
import { withoutFit, type Period, type Query, type Range } from '#src/query.ts';

export interface ZoomStep extends Range {
  period: Period;
}

export interface ZoomState {
  query: Query | null;
  loading: boolean;
  zoomHistory: ZoomStep[];
}

export interface ZoomContext {
  store: { getState(): ZoomState; update(change: Partial<ZoomState>): void };
}

export interface ZoomActions {
  apply(query: Query): void;
  zoom(range: Range): void;
  zoomOut(): void;
  keepRange(): void;
}

function isSameView(step: ZoomStep, query: Query): boolean {
  return step.since === query.since && step.until === query.until && step.period === query.period;
}

export function settledView(
  { store }: Pick<ZoomContext, 'store'>,
  query: Query,
  shown: Query,
  { period }: { period: QueryPeriod },
): { query: Query; zoomHistory?: ZoomStep[] } {
  if (!query.fitPeriod) return { query: shown };
  const adopted = { ...withoutFit(shown), period: period as Period };
  const { zoomHistory } = store.getState();
  const last = zoomHistory.at(-1);
  return last && isSameView(last, adopted)
    ? { query: adopted, zoomHistory: zoomHistory.slice(0, -1) }
    : { query: adopted };
}

function isOtherRange(from: Query, to: Query): boolean {
  return from.since !== to.since || from.until !== to.until;
}

function isOtherSelection(from: Query, to: Query): boolean {
  if (from.repos.join() !== to.repos.join()) return true;
  const toYears = to.period === 'yearly' && from.period !== 'yearly';
  return !toYears && isOtherRange(from, to);
}

function appliedQuery(previous: Query | null, next: Query): Query {
  const stillFitting = previous?.fitPeriod && previous.period === next.period && !isOtherRange(previous, next);
  return stillFitting ? { ...next, fitPeriod: true } : withoutFit(next);
}

function historyAfterApply({ store }: ZoomContext, next: Query): ZoomStep[] {
  const { query, zoomHistory } = store.getState();
  return query && isOtherSelection(query, next) ? [] : zoomHistory;
}

export function zoomActions({ store }: ZoomContext, load: (query: Query) => void): ZoomActions {
  return {
    apply(next) {
      const query = appliedQuery(store.getState().query, next);
      store.update({ zoomHistory: historyAfterApply({ store }, query) });
      load(query);
    },
    zoom({ since, until }) {
      const { query, loading, zoomHistory } = store.getState();
      if (!query || loading) return;
      const step = { since: query.since, until: query.until, period: query.period };
      store.update({ zoomHistory: [...zoomHistory, step] });
      load({ ...query, since, until, fitPeriod: true });
    },
    zoomOut() {
      const { query, loading, zoomHistory } = store.getState();
      const step = zoomHistory.at(-1);
      if (!query || loading || !step) return;
      store.update({ zoomHistory: zoomHistory.slice(0, -1) });
      load({ ...withoutFit(query), ...step });
    },
    keepRange() {
      if (!store.getState().loading) store.update({ zoomHistory: [] });
    },
  };
}
