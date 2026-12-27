import type { DashboardProgress, GroupAvailability, GroupResult } from '@fluxion/insight';
import type { Query } from './query.js';
import type { Ticket } from './session-store.js';
import type { ZoomStep } from './zoom-session.js';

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
