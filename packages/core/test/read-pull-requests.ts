import {
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  type Dashboard,
  type LocalCacheReader,
  type ProgressListener,
} from '../src/index.js';
import { groupOf } from '../src/metric-groups.js';
import type { MetricPorts } from '../src/metric-ports.js';
import type { DashboardRequest } from '../src/features/dashboard/dashboard-query.js';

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
