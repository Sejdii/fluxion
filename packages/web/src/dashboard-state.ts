import type { DashboardProgress, GroupAvailability, GroupResult, ShownSprint } from '@fluxion/insight';
import type { ProductSession, ProductWeb } from '@fluxion/insight/web';
import type { RepositoryOption } from '@fluxion/workspace';
import { NO_AGENTS, type AgentActions, type AgentSource, type AgentState } from '#src/agent-session.ts';
import {
  NO_HOLIDAY_PLACES,
  type HolidayPlacesActions,
  type HolidayPlacesShown,
  type HolidayPlacesSource,
} from '#src/holiday-places-session.ts';
import type { LoadOptions } from '#src/api.ts';
import type { GroupResults } from '#src/loader.ts';
import type { GroupQuery, Query } from '#src/query.ts';
import type { ZoomActions, ZoomState } from '#src/zoom-session.ts';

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
  loadingCount: number | null;
  progress: DashboardProgress | null;
  sprint: ShownSprint | null;
  sprintError: string | null;
  holidayPlaces: HolidayPlacesShown;
}

export interface DashboardActions extends AgentActions, ZoomActions, HolidayPlacesActions {
  products: readonly ProductWeb[];
  productSessions: ReadonlyMap<string, ProductSession>;
  openGroup(id: string): void;
  refresh(): void;
  retry(): void;
  cancel(): void;
  saveSprint(start: string, end: string): void;
}

export interface DashboardSource extends AgentSource, HolidayPlacesSource {
  repositories(): Promise<RepositoryOption[]>;
  timeZone(): Promise<string | null>;
  sprint(timeZone?: string): Promise<ShownSprint | null>;
  saveSprint(start: string, end: string, timeZone?: string): Promise<ShownSprint>;
  groups(repos: string[], refresh: boolean): Promise<GroupAvailability[]>;
  result(group: string, query: GroupQuery, refresh: boolean, options?: LoadOptions): Promise<GroupResult>;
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
  loadingCount: null,
  progress: null,
  sprint: null,
  sprintError: null,
  holidayPlaces: NO_HOLIDAY_PLACES,
  zoomHistory: [],
  ...NO_AGENTS,
};
