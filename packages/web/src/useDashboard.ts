import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  addAgent,
  fetchAgents,
  removeAgent,
  resetAgents,
  deleteLocalCache,
  deleteLocalCacheRepository,
  fetchDashboard,
  fetchGitDashboard,
  fetchGroups,
  fetchLocalCacheStorage,
  fetchLocalCacheSummary,
  fetchPullRequestCount,
  fetchRepositories,
  fetchServerTimeZone,
  fetchSprint,
  saveRange,
  saveSprint,
  turnAutoSave,
} from './api.js';
import type { DashboardActions, DashboardState } from './dashboard-state.js';
import { createLoadSession } from './load-session.js';

const SOURCE = {
  repositories: fetchRepositories,
  timeZone: fetchServerTimeZone,
  sprint: fetchSprint,
  saveSprint,
  groups: fetchGroups,
  count: fetchPullRequestCount,
  dashboard: fetchDashboard,
  gitDashboard: fetchGitDashboard,
  localCache: fetchLocalCacheSummary,
  storage: fetchLocalCacheStorage,
  deleteRepository: deleteLocalCacheRepository,
  deleteAll: deleteLocalCache,
  turnAutoSave,
  saveRange,
  agents: fetchAgents,
  addAgent,
  removeAgent,
  resetAgents,
};

function browserStorage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function useDashboard(): DashboardState & DashboardActions {
  const [session] = useState(() =>
    createLoadSession({ source: SOURCE, storage: browserStorage(), today: () => new Date() }),
  );
  const state = useSyncExternalStore(session.subscribe, session.getState);
  useEffect(() => session.start(), [session]);
  return { ...state, ...session };
}
