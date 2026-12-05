import { composeDashboard, startDashboard } from '../packages/cli/src/index.js';
import {
  InMemoryExportStore,
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type Migration,
  type RepositoryRef,
} from '../packages/core/src/index.js';

export interface InMemoryDashboard {
  url: string;
  source: InMemoryPullRequestSource;
  refresh(): Promise<void>;
  close(): Promise<void>;
}

export async function startInMemoryDashboard(
  repositories: RepositoryRef[],
  migrations: Migration[] = [],
): Promise<InMemoryDashboard> {
  const source = new InMemoryPullRequestSource();
  const dashboard = await composeDashboard(
    {
      pullRequests: source,
      repositories: {
        directory: process.cwd(),
        locate: async (paths) =>
          repositories
            .map((repository) => ({ path: repository.name, repository }))
            .filter(({ path }) => !paths || paths.includes(path)),
      },
      readMigrations: async () => migrations,
      exportStore: () => new InMemoryExportStore(),
      localCache: new InMemoryLocalCache(),
      autoSave: new InMemoryAutoSaveSetting(),
      now: () => new Date(),
    },
    {},
  );
  const { url, close } = await startDashboard(dashboard);
  return { url, source, refresh: () => dashboard.refresh(), close };
}
