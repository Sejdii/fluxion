import type { ProductWeb } from '@fluxion/insight/web';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  addAgent,
  fetchAgents,
  removeAgent,
  resetAgents,
  fetchGroupResult,
  fetchGroups,
  fetchRepositories,
  fetchServerTimeZone,
  fetchSprint,
  saveSprint,
} from './api.js';
import type { DashboardActions, DashboardState } from './dashboard-state.js';
import { createLoadSession } from './load-session.js';

const SOURCE = {
  repositories: fetchRepositories,
  timeZone: fetchServerTimeZone,
  sprint: fetchSprint,
  saveSprint,
  groups: fetchGroups,
  result: fetchGroupResult,
  agents: fetchAgents,
  addAgent,
  removeAgent,
  resetAgents,
};

function browserStorage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function useDashboard(products: readonly ProductWeb[]): DashboardState & DashboardActions {
  const [session] = useState(() =>
    createLoadSession({ source: SOURCE, products, storage: browserStorage(), today: () => new Date() }),
  );
  const state = useSyncExternalStore(session.subscribe, session.getState);
  useEffect(() => session.start(), [session]);
  return { ...state, ...session };
}
