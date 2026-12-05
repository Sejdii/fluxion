import type { Runners } from '../src/program.js';

const unused = () => Promise.reject(new Error('not used'));

export const unusedRunners: Runners = {
  metric: unused,
  explain: unused,
  exportHistory: unused,
  saveToLocalCache: unused,
  localCacheStatus: unused,
  clearLocalCache: unused,
  turnAutoSave: unused,
  serve: unused,
};
