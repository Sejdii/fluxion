import type { Runners } from '../src/program.js';
import type { LocalCacheUseCase, SprintUseCase } from '../src/http/dashboard-app.js';

const unused = () => Promise.reject(new Error('not used'));

export const unusedRunners: Runners = {
  metric: unused,
  explain: unused,
  exportHistory: unused,
  saveToLocalCache: unused,
  localCacheStatus: unused,
  clearLocalCache: unused,
  turnAutoSave: unused,
  showDefaultPort: unused,
  setDefaultPort: unused,
  resetDefaultPort: unused,
  showSprint: unused,
  setSprint: unused,
  resetSprint: unused,
  serve: unused,
};

export const unusedLocalCache: LocalCacheUseCase = {
  status: unused,
  storage: unused,
  deleteRepository: unused,
  deleteAll: unused,
  turnAutoSave: unused,
  saveRange: unused,
};

export const unusedSprint: SprintUseCase = { show: unused, set: unused };

export const unusedDashboardParts = { localCache: unusedLocalCache, sprint: unusedSprint };
