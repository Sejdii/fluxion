import type { ProductWeb } from '@fluxion/insight/web';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  addAgent,
  fetchAgents,
  removeAgent,
  resetAgents,
  fetchGroupResult,
  fetchGroups,
  fetchHolidayCountries,
  fetchHolidayRegions,
  fetchRepositories,
  fetchServerTimeZone,
  fetchSprint,
  saveSprint,
} from '#src/api.ts';
import type { DashboardActions, DashboardSource, DashboardState } from '#src/dashboard-state.ts';
import { createLoadSession } from '#src/load-session.ts';

const HTTP_SOURCE: DashboardSource = {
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
  holidayCountries: fetchHolidayCountries,
  holidayRegions: fetchHolidayRegions,
};

function browserStorage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

export function useDashboard(products: readonly ProductWeb[], source = HTTP_SOURCE): DashboardState & DashboardActions {
  const [session] = useState(() =>
    createLoadSession({ source, products, storage: browserStorage(), today: () => new Date() }),
  );
  const state = useSyncExternalStore(session.subscribe, session.getState);
  useEffect(() => session.start(), [session]);
  return { ...state, ...session };
}
