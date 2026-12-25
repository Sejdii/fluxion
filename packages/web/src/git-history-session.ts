import type { GitDashboard } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import { rememberSettings } from './dashboard-settings.js';
import { queryKey, type Query } from './query.js';
import type { Ticket } from './session-store.js';
import { settledView, type ZoomContext, type ZoomStep } from './zoom-session.js';

export const GIT_HISTORY = 'git';

interface GitState {
  loading: boolean;
  error: string | null;
  query: Query | null;
  gitDashboard: GitDashboard | null;
  zoomHistory?: ZoomStep[];
}

export interface GitContext {
  source: { gitDashboard(query: Query, options?: LoadOptions): Promise<GitDashboard> };
  storage: SettingsStorage | undefined;
  gitCache: Map<string, GitDashboard>;
}

function asGitQuery({ gitOnlyAuthor, ...query }: Query): Query {
  return { ...query, onlyAuthor: gitOnlyAuthor === true, includeAgents: false };
}

export async function resolveGit(
  { source, gitCache }: GitContext,
  query: Query,
  refresh: boolean,
  options: LoadOptions,
): Promise<GitDashboard> {
  const asked = asGitQuery(query);
  const key = queryKey(asked);
  const cached = refresh ? undefined : gitCache.get(key);
  if (cached) return cached;
  const git = await source.gitDashboard(asked, options);
  gitCache.set(key, git);
  return git;
}

export function openGitHistory(
  context: GitContext & Pick<ZoomContext, 'store'>,
  query: Query,
  refresh: boolean,
  ticket: Ticket<GitState>,
): void {
  resolveGit(context, query, refresh, { signal: ticket.signal }).then(
    (gitDashboard) => {
      if (!ticket.isCurrent()) return;
      rememberSettings(context.storage, query);
      const shown = withServerSettings(query, gitDashboard);
      const view = settledView(context, query, shown, gitDashboard);
      context.gitCache.set(queryKey(asGitQuery(view.query)), gitDashboard);
      ticket.apply({ loading: false, gitDashboard, ...view });
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}
