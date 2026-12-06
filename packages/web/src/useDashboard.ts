import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  deleteLocalCache,
  deleteLocalCacheRepository,
  fetchDashboard,
  fetchLocalCacheStorage,
  fetchLocalCacheSummary,
  fetchPullRequestCount,
  fetchRepositories,
  fetchServerTimeZone,
  saveRange,
  turnAutoSave,
} from './api.js';
import { createLoadSession, type DashboardActions, type DashboardState } from './load-session.js';

const SOURCE = {
  repositories: fetchRepositories,
  timeZone: fetchServerTimeZone,
  count: fetchPullRequestCount,
  dashboard: fetchDashboard,
  localCache: fetchLocalCacheSummary,
  storage: fetchLocalCacheStorage,
  deleteRepository: deleteLocalCacheRepository,
  deleteAll: deleteLocalCache,
  turnAutoSave,
  saveRange,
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
  const { apply, refresh, retry, cancel, saveRange, turnAutoSave } = session;
  const { openStorage, closeStorage, deleteRepository, deleteAll } = session;
  return {
    ...state,
    apply,
    refresh,
    retry,
    cancel,
    saveRange,
    turnAutoSave,
    openStorage,
    closeStorage,
    deleteRepository,
    deleteAll,
  };
}
