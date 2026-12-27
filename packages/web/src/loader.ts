import type { DashboardProgress, GroupAvailability, GroupResult } from '@fluxion/insight';
import type { LocalCacheSummary } from '@fluxion/pull-requests';
import type { GroupQuery, Query } from './query.js';
import type { Ticket } from './session-store.js';
import type { ZoomStep } from './zoom-session.js';

export type GroupResults = Readonly<Record<string, GroupResult>>;

export interface OpeningState {
  results: GroupResults;
  groups: GroupAvailability[];
  loading: boolean;
  error: string | null;
  query: Query | null;
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
  zoomHistory: ZoomStep[];
}

export interface HookContext {
  source: {
    count(query: GroupQuery): Promise<number>;
    localCache(): Promise<LocalCacheSummary>;
  };
  store: { update(change: { localCache: LocalCacheSummary }): void };
}

export interface LoaderHooks {
  fetching?(context: HookContext, query: GroupQuery, ticket: Ticket<OpeningState>): void;
  loaded?(context: HookContext): void;
  keepsLocalCache?: true;
}

export type GroupHooks = Readonly<Record<string, LoaderHooks>>;

export interface OpensGroup {
  open(query: Query, refresh: boolean, ticket: Ticket<OpeningState>): void;
}

export interface ForgetsResults {
  forget(): void;
}

export interface ReloadsInPlace {
  reload(query: Query, options: { signal: AbortSignal }): Promise<GroupResult>;
}
