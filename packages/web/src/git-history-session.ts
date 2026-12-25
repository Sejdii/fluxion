import type { GitDashboard } from '@fluxion/core';
import type { LoadOptions } from './api.js';
import { rememberSettings, withServerSettings, type SettingsStorage } from './dashboard-settings.js';
import type { Loader, OpeningState } from './loader.js';
import { queryKey, type Query } from './query.js';
import type { Ticket } from './session-store.js';
import { settledView, type ZoomContext } from './zoom-session.js';

export const GIT_HISTORY = 'git';

export interface GitContext extends Pick<ZoomContext, 'store'> {
  source: { gitDashboard(query: Query, options?: LoadOptions): Promise<GitDashboard> };
  storage: SettingsStorage | undefined;
}

type GitCache = Map<string, GitDashboard>;

function asGitQuery({ gitOnlyAuthor, ...query }: Query): Query {
  return { ...query, onlyAuthor: gitOnlyAuthor === true, includeAgents: false };
}

async function resolveGit(
  { source }: GitContext,
  cache: GitCache,
  query: Query,
  { refresh, ...options }: LoadOptions & { refresh?: boolean },
): Promise<GitDashboard> {
  const asked = asGitQuery(query);
  const key = queryKey(asked);
  const cached = refresh ? undefined : cache.get(key);
  if (cached) return cached;
  const git = await source.gitDashboard(asked, options);
  cache.set(key, git);
  return git;
}

function openGitHistory(
  context: GitContext,
  cache: GitCache,
  query: Query,
  { refresh, ticket }: { refresh: boolean; ticket: Ticket<OpeningState> },
): void {
  resolveGit(context, cache, query, { refresh, signal: ticket.signal }).then(
    (gitDashboard) => {
      if (!ticket.isCurrent()) return;
      rememberSettings(context.storage, query);
      const shown = withServerSettings(query, gitDashboard);
      const view = settledView(context, query, shown, gitDashboard);
      cache.set(queryKey(asGitQuery(view.query)), gitDashboard);
      ticket.apply({ loading: false, gitDashboard, ...view });
    },
    (error: Error) => ticket.apply({ loading: false, error: error.message }),
  );
}

export function createGitHistoryLoader(context: GitContext): Loader {
  const cache: GitCache = new Map();
  return {
    open: (query, refresh, ticket) => openGitHistory(context, cache, query, { refresh, ticket }),
    forget: () => cache.clear(),
    reload: async (query, options) => ({ gitDashboard: await resolveGit(context, cache, query, options) }),
    onlyAuthorChange: (gitOnlyAuthor) => ({ gitOnlyAuthor }),
  };
}
