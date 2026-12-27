import {
  createPullRequestGroup,
  InMemoryAgentListSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  type Dashboard,
  type GroupQuery,
  type LocalCacheReader,
  type ProgressListener,
  type PullRequestGroupPorts,
} from '../src/index.js';
import type { MetricPorts } from '../src/metric-ports.js';
import { checkoutsAt } from '../../pull-requests/test/domain/in-memory-folder.js';

type ReadPorts = MetricPorts & { localCache?: LocalCacheReader };

type PullRequestRequest = GroupQuery & { family?: string };

function groupPortsOf(ports: ReadPorts, now: Date): PullRequestGroupPorts {
  const { pullRequests, repositories, migrations = [], exports, agentList, localCache } = ports;
  return {
    fetchedActivity: Object.assign(pullRequests, { clear: () => Promise.resolve() }),
    repositories: Object.assign(checkoutsAt({}), { identify: () => repositories.find() }),
    start: { migrations },
    exportStore: () => Object.assign(new InMemoryExportStore(), exports),
    agentList: Object.assign(new InMemoryAgentListSetting(), agentList),
    localCache: localCache ?? new InMemoryLocalCache(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    now: () => now,
  };
}

export async function readPullRequests(
  ports: ReadPorts,
  request: PullRequestRequest,
  now: Date,
  onProgress?: ProgressListener,
): Promise<Dashboard> {
  return (await createPullRequestGroup(groupPortsOf(ports, now)).read(request, onProgress)) as Dashboard;
}
