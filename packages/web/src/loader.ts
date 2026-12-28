import type { DashboardProgress, GroupAvailability, GroupResult } from '@fluxion/insight';
import type { Query } from '#src/query.ts';
import type { Ticket } from '#src/session-store.ts';
import type { ZoomStep } from '#src/zoom-session.ts';

export type GroupResults = Readonly<Record<string, GroupResult>>;

export interface OpeningState {
  results: GroupResults;
  groups: GroupAvailability[];
  loading: boolean;
  error: string | null;
  query: Query | null;
  loadingCount: number | null;
  progress: DashboardProgress | null;
  zoomHistory: ZoomStep[];
}

export interface OpensGroup {
  open(query: Query, refresh: boolean, ticket: Ticket<OpeningState>): void;
}

export interface ForgetsResults {
  forget(): void;
}

export interface ReloadsInPlace {
  reload(query: Query, options: { signal: AbortSignal }): Promise<GroupResult>;
}
