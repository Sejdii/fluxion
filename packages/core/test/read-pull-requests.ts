import {
  InMemoryExportStore,
  InMemoryLocalCache,
  type Dashboard,
  type LocalCacheReader,
  type ProgressListener,
} from '../src/index.js';
import type { MetricPorts } from '../src/metric-ports.js';
import { queryDashboard, type DashboardRequest } from '../src/features/dashboard/dashboard-query.js';

type PullRequestRequest = Omit<DashboardRequest, 'family'> & { family?: string };

export function readPullRequests(
  ports: MetricPorts & { localCache?: LocalCacheReader },
  request: PullRequestRequest,
  now: Date,
  onProgress?: ProgressListener,
): Promise<Dashboard> {
  return queryDashboard(
    { exports: new InMemoryExportStore(), localCache: new InMemoryLocalCache(), ...ports },
    { ...request, family: 'pr' },
    now,
    onProgress,
  );
}
