import { resolve } from 'node:path';
import { composeDashboard, startDashboard } from '../packages/cli/src/index.js';
import { InMemoryAgentListSetting } from '../packages/people/src/domain/index.js';
import {
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type Migration,
  type RepositoryRef,
} from '../packages/pull-requests/src/domain/index.js';
import { InMemorySprintSetting } from '../packages/insight/src/domain/index.js';
import { InMemoryGitHistorySource } from '../packages/git-history/src/domain/index.js';
import { locatorOf } from '../packages/cli/test/fake-locator.js';
import { adaptersOver } from '../packages/cli/test/adapters-over.js';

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
      now: () => new Date(),
    }),
    {},
  );
  const { url, close } = await startDashboard(dependencies);
  return { url, ...stores, gitHistory, refresh: () => dependencies.dashboard.refresh(), close };
}
