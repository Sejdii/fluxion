import type { DashboardProgress, GroupAvailability, GroupResult, ShownSprint } from '@fluxion/insight';
import type { LocalCacheCoverage, LocalCacheStorage, LocalCacheSummary } from '@fluxion/pull-requests';
import type { RepositoryOption } from '@fluxion/workspace';
import { NO_AGENTS, type AgentActions, type AgentSource, type AgentState } from './agent-session.js';
import type { LoadOptions } from './api.js';
import type { GroupResults } from './loader.js';
import type { GroupQuery, Query } from './query.js';
import type { ZoomActions, ZoomState } from './zoom-session.js';

export interface DashboardState
  extends Pick<AgentState, 'agents' | 'agentsError' | 'agentModeError' | 'agentsOpen'>, Pick<ZoomState, 'zoomHistory'> {
  options: RepositoryOption[];
  serverTimeZone: string | null;
  groups: GroupAvailability[];
  activeGroup: string | null;
  cancelled: boolean;
  query: Query | null;
  results: GroupResults;
  error: string | null;
  loading: boolean;
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
  localCache: LocalCacheSummary | null;
  saving: boolean;
  localCacheError: string | null;
  storageOpen: boolean;
  storage: LocalCacheStorage | null;
  sprint: ShownSprint | null;
  sprintError: string | null;
}

export interface DashboardActions extends AgentActions, ZoomActions {
  openGroup(id: string): void;
  refresh(): void;
  retry(): void;
  cancel(): void;
  saveRange(): void;
  turnAutoSave(on: boolean): void;
  openStorage(): void;
  closeStorage(): void;
  deleteRepository(name: string): void;
  deleteAll(): void;
  saveSprint(start: string, end: string): void;
}

export interface DashboardSource extends AgentSource {
  repositories(): Promise<RepositoryOption[]>;
  timeZone(): Promise<string | null>;
  sprint(timeZone?: string): Promise<ShownSprint | null>;
  saveSprint(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
  groups(repos: string[], refresh: boolean): Promise<GroupAvailability[]>;
  count(query: GroupQuery): Promise<number>;
  result(group: string, query: GroupQuery, refresh: boolean, options?: LoadOptions): Promise<GroupResult>;
  localCache(): Promise<LocalCacheSummary>;
  turnAutoSave(on: boolean): Promise<LocalCacheSummary>;
  saveRange(query: GroupQuery): Promise<LocalCacheCoverage>;
  storage(): Promise<LocalCacheStorage>;
  deleteRepository(name: string): Promise<LocalCacheStorage>;
  deleteAll(): Promise<LocalCacheStorage>;
}

export interface LoadSession extends DashboardActions {
  start(): void;
  getState(): DashboardState;
  subscribe(listener: () => void): () => void;
}

export const INITIAL: DashboardState = {
  options: [],
  serverTimeZone: null,
  groups: [],
  activeGroup: null,
  cancelled: false,
  query: null,
  results: {},
  error: null,
  loading: true,
  pullRequestCount: null,
  progress: null,
  localCache: null,
  saving: false,
  localCacheError: null,
  storageOpen: false,
  storage: null,
  sprint: null,
  sprintError: null,
  zoomHistory: [],
  ...NO_AGENTS,
};
