import {
  createFetchedActivity,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
  type DashboardUseCasePorts,
  type FetchedPullRequest,
  type LocalCacheUseCasePorts,
  type RepositoryRef,
  type StartingValues,
} from '../../src/index.js';
import { checkoutsAt } from './in-memory-folder.js';

export const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
export const outside: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'outside' };

export function mergedOn(day: string, number = 1): FetchedPullRequest & { mergedAt: string } {
  return {
    number,
    author: null,
    createdAt: `${day}T00:00:00Z`,
    mergedAt: `${day}T12:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

export function world(start?: Partial<StartingValues>) {
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(web, [mergedOn('2026-04-10')]);
  pullRequests.set(outside, [mergedOn('2026-04-11', 2), mergedOn('2026-04-12', 3)]);
  const stores = {
    pullRequests,
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
  };
  const now = () => new Date('2026-05-20T10:00:00Z');
  const ports: DashboardUseCasePorts & LocalCacheUseCasePorts = {
    ...stores,
    fetchedActivity: createFetchedActivity({ ...stores, now }),
    gitHistory: new InMemoryGitHistorySource(),
    repositories: checkoutsAt({ web, '../outside': outside }),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    now,
    start: { repos: ['web'], migrations: [], ...start },
  };
  return { ...stores, ports };
}
