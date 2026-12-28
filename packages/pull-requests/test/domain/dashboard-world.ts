import {
  createDashboardUseCases,
  InMemoryPublicHolidays,
  InMemorySprintSetting,
  type DashboardUseCasePorts,
} from '@fluxion/insight';
import {
  deletedAccount,
  createFetchedActivity,
  createPullRequestGroup,
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type PullRequestActivity,
  type LocalCacheUseCasePorts,
  type PullRequestGroupPorts,
  type RepositoryRef,
  type StartingValues,
} from '#src/domain/index.ts';
import { InMemoryAgentListSetting } from '@fluxion/people';
import { selectRepositories } from '@fluxion/workspace';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';

export const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
export const outside: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'outside' };

export function mergedOn(day: string, number = 1): PullRequestActivity {
  return {
    number,
    author: deletedAccount,
    createdAt: `${day}T00:00:00Z`,
    state: 'merged',
    mergedAt: `${day}T12:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

export type WorldPorts = PullRequestGroupPorts &
  Omit<DashboardUseCasePorts, 'groups' | 'repositories' | 'start'> &
  LocalCacheUseCasePorts;

export function dashboardOver(ports: WorldPorts) {
  const pullRequests = createPullRequestGroup(ports);
  const groups = [pullRequests];
  const repositories = selectRepositories(ports.repositories, ports.start?.repos);
  const dashboard = createDashboardUseCases({ ...ports, groups, repositories });
  return { ...dashboard, count: pullRequests.count };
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
  const ports: WorldPorts = {
    ...stores,
    fetchedActivity: createFetchedActivity({ ...stores, now }),
    repositories: checkoutsAt({ web, '../outside': outside }),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    publicHolidays: new InMemoryPublicHolidays(),
    now,
    start: { repos: ['web'], migrations: [], ...start },
  };
  return { ...stores, ports };
}
