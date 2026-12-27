import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
} from '@fluxion/core';
import { InMemoryGitHistorySource } from '@fluxion/git-history';
import type { Adapters } from '../src/composition.js';
import { locatorOf } from './fake-locator.js';

export function adaptersOver<Overrides extends Partial<Adapters>>(overrides: Overrides): Adapters & Overrides {
  return {
    pullRequests: new InMemoryPullRequestSource(),
    gitHistory: new InMemoryGitHistorySource(),
    repositories: locatorOf('/work', () => []),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
    ...overrides,
  };
}
