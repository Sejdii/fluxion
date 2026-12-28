import { resolve } from 'node:path';
import { composeDashboard, startDashboard } from '@fluxion/cli';
import { InMemoryAgentListSetting } from '@fluxion/people';
import {
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type Migration,
  type RepositoryRef,
} from '@fluxion/pull-requests';
import { InMemoryHolidayPlaces, InMemoryPublicHolidays, InMemorySprintSetting } from '@fluxion/insight';
import { InMemoryGitHistorySource } from '@fluxion/git-history';
import { adaptersOver, locatorOf } from '@fluxion/cli/testing';

export interface InMemoryDashboard {
  url: string;
  source: InMemoryPullRequestSource;
  gitHistory: InMemoryGitHistorySource;
  localCache: InMemoryLocalCache;
  autoSave: InMemoryAutoSaveSetting;
  sprint: InMemorySprintSetting;
  agentList: InMemoryAgentListSetting;
  refresh(): Promise<void>;
  close(): Promise<void>;
}

function withoutGit(repositories: RepositoryRef[]): InMemoryGitHistorySource {
  const gitHistory = new InMemoryGitHistorySource();
  repositories.forEach(({ name }) => gitHistory.failWith(resolve(process.cwd(), name), 'noGit'));
  return gitHistory;
}

function locatedIn(repositories: RepositoryRef[]) {
  return locatorOf(process.cwd(), (paths) =>
    repositories
      .map((repository) => ({ path: repository.name, repository }))
      .filter(({ path }) => !paths || paths.includes(path)),
  );
}

function germanHolidays() {
  return {
    publicHolidays: new InMemoryPublicHolidays({ DE: [], 'DE-BY': [] }),
    holidayPlaces: new InMemoryHolidayPlaces([{ code: 'DE', name: 'Germany' }], {
      DE: [{ code: 'DE-BY', name: 'Bayern' }],
    }),
  };
}

function inMemoryStores() {
  return {
    source: new InMemoryPullRequestSource(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
  };
}

export async function startInMemoryDashboard(
  repositories: RepositoryRef[],
  migrations: Migration[] = [],
  gitHistory: InMemoryGitHistorySource = withoutGit(repositories),
): Promise<InMemoryDashboard> {
  const stores = inMemoryStores();
  const { source, localCache, autoSave, sprint, agentList } = stores;
  const dependencies = await composeDashboard(
    adaptersOver({
      pullRequests: source,
      repositories: locatedIn(repositories),
      gitHistory,
      githubAccess: async () => ({ state: 'ready', hosts: repositories.map(({ host }) => host) }),
      readMigrations: async () => migrations,
      localCache,
      autoSave,
      sprint,
      agentList,
      ...germanHolidays(),
      now: () => new Date(),
    }),
    {},
  );
  const { url, close } = await startDashboard(dependencies);
  return { url, ...stores, gitHistory, refresh: () => dependencies.dashboard.refresh(), close };
}
