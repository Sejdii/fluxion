import { fakeSprint } from '../../core/test/use-case-fakes.js';
import type { Runners } from '../src/program.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeRunners(overrides: Partial<Runners> = {}): Runners {
  return {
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
    sprint: fakeSprint(),
    listAgents: unused,
    addAgent: unused,
    removeAgent: unused,
    resetAgents: unused,
    serve: unused,
    ...overrides,
  };
}
