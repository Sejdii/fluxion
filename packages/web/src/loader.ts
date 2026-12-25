import type { Dashboard, DashboardProgress, GitDashboard } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import type { Query } from './query.js';
import type { Ticket } from './session-store.js';
import type { ZoomStep } from './zoom-session.js';

export interface LoadedResults {
  dashboard: Dashboard | null;
  gitDashboard: GitDashboard | null;
}

export interface OpeningState extends LoadedResults {
  loading: boolean;
  error: string | null;
  query: Query | null;
  pullRequestCount: number | null;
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
  reload(query: Query, options: LoadOptions): Promise<Partial<LoadedResults>>;
  onlyAuthorChange(choice: boolean): Partial<Query>;
}

export type Loader = OpensGroup & ForgetsResults & ReloadsInPlace;
