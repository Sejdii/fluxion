import {
  createPullRequestGroup,
  InMemoryExportStore,
  InMemoryLocalCache,
  type Dashboard,
  type LocalCacheReader,
  type PullRequestGroupPorts,
} from '#src/domain/index.ts';
import { InMemoryAgentListSetting } from '@fluxion/people';
import type { GroupQuery, ProgressListener } from '@fluxion/insight';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';

type ReadPorts = MetricPorts & { localCache?: LocalCacheReader };

type PullRequestRequest = GroupQuery & { family?: string };

function groupPortsOf(ports: ReadPorts, now: Date): PullRequestGroupPorts {
  const { pullRequests, repositories, migrations = [], exports, agentList, localCache, publicHolidays } = ports;
  return {
    fetchedActivity: Object.assign(pullRequests, { clear: () => Promise.resolve() }),
    repositories: Object.assign(checkoutsAt({}), { identify: () => repositories.find() }),
    start: { migrations },
    exportStore: () => Object.assign(new InMemoryExportStore(), exports),
    agentList: Object.assign(new InMemoryAgentListSetting(), agentList),
    localCache: localCache ?? new InMemoryLocalCache(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    publicHolidays,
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
