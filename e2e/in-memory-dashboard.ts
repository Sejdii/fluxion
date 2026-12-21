import { resolve } from 'node:path';
import { composeDashboard, startDashboard } from '../packages/cli/src/index.js';
import {
  InMemoryExportStore,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  type Migration,
  type RepositoryRef,
} from '../packages/core/src/index.js';
import { locatorOf } from '../packages/cli/test/fake-locator.js';

export interface InMemoryDashboard {
  url: string;
  source: InMemoryPullRequestSource;
  gitHistory: InMemoryGitHistorySource;
  localCache: InMemoryLocalCache;
  autoSave: InMemoryAutoSaveSetting;
  sprint: InMemorySprintSetting;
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

export async function startInMemoryDashboard(
  repositories: RepositoryRef[],
  migrations: Migration[] = [],
  gitHistory: InMemoryGitHistorySource = withoutGit(repositories),
): Promise<InMemoryDashboard> {
  const source = new InMemoryPullRequestSource();
  const localCache = new InMemoryLocalCache();
  const autoSave = new InMemoryAutoSaveSetting();
  const sprint = new InMemorySprintSetting();
  const dashboard = await composeDashboard(
    {
      pullRequests: source,
      repositories: locatedIn(repositories),
      gitHistory,
      githubAccess: async () => ({ state: 'ready', hosts: repositories.map(({ host }) => host) }),
      readMigrations: async () => migrations,
      exportStore: () => new InMemoryExportStore(),
      localCache,
      autoSave,
      defaultPort: new InMemoryDefaultPortSetting(),
      sprint,
      now: () => new Date(),
    },
    {},
  );
  const { url, close } = await startDashboard(dashboard);
  return { url, source, gitHistory, localCache, autoSave, sprint, refresh: () => dashboard.refresh(), close };
}
