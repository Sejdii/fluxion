import {
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  groupOf,
  type Dashboard,
  type LocalCacheReader,
  type MetricPorts,
  type DashboardRequest,
  type ProgressListener,
} from '../src/index.js';

type PullRequestRequest = Omit<DashboardRequest, 'family'> & { family?: string };

export async function readPullRequests(
  ports: MetricPorts & { localCache?: LocalCacheReader },
  request: PullRequestRequest,
  now: Date,
  onProgress?: ProgressListener,
): Promise<Dashboard> {
  const read = { ...request };
  delete read.family;
  const group = groupOf('pr');
  if (!group) throw new Error('The pull request group is not registered');
  const result = await group.read(
    read,
    {
      migrations: [],
      exports: new InMemoryExportStore(),
      localCache: new InMemoryLocalCache(),
      gitHistory: new InMemoryGitHistorySource(),
      gitRepositories: { find: () => Promise.resolve([]) },
      ...ports,
      now: () => now,
    },
    onProgress,
  );
  return result as Dashboard;
}
