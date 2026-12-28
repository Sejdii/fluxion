import {
  createPullRequestGroup,
  type Dashboard,
  type LocalCacheReader,
  type PullRequestGroupPorts,
} from '#src/domain/index.ts';
import type { GroupQuery, ProgressListener } from '@fluxion/insight';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';
import { portsOver } from '#test/domain/repository-ports.ts';

type ReadPorts = MetricPorts & { localCache?: LocalCacheReader };

type PullRequestRequest = GroupQuery & { family?: string };

function groupPortsOf(ports: ReadPorts, now: Date): PullRequestGroupPorts {
  const { pullRequests, repositories, migrations = [], exports, agentList, localCache, publicHolidays } = ports;
  const defaults = portsOver();
  return {
    ...defaults,
    ...ports,
    fetchedActivity: Object.assign(pullRequests, { clear: () => Promise.resolve() }),
    repositories: Object.assign(checkoutsAt({}), { identify: () => repositories.find() }),
    start: { migrations },
    exportStore: () => Object.assign(defaults.exports, exports),
    agentList: Object.assign(defaults.agentList, agentList),
    localCache: localCache ?? defaults.localCache,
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
