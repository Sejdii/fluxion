import { createDashboardUseCases, type DashboardUseCasePorts } from '@fluxion/insight';
import {
  deletedAccount,
  createPullRequestGroup,
  type PullRequestActivity,
  type LocalCacheUseCasePorts,
  type PullRequestGroupPorts,
  type RepositoryRef,
  type StartingValues,
} from '#src/domain/index.ts';
import { selectRepositories } from '@fluxion/workspace';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';
import { portsOver } from '#test/domain/repository-ports.ts';

export const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
export const outside: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'outside' };

export function mergedOn(day: string, number = 1): PullRequestActivity {
  return {
    number,
    author: deletedAccount,
    createdAt: `${day}T00:00:00Z`,
    state: 'merged',
    mergedAt: `${day}T12:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

export type WorldPorts = PullRequestGroupPorts &
  Omit<DashboardUseCasePorts, 'groups' | 'repositories' | 'start'> &
  LocalCacheUseCasePorts;

export function dashboardOver(ports: WorldPorts) {
  const pullRequests = createPullRequestGroup(ports);
  const groups = [pullRequests];
  const repositories = selectRepositories(ports.repositories, ports.start?.repos);
  const dashboard = createDashboardUseCases({ ...ports, groups, repositories });
  return { ...dashboard, count: pullRequests.count };
}

export function world(start?: Partial<StartingValues>) {
  const ports = portsOver({
    repositories: checkoutsAt({ web, '../outside': outside }),
    start: { repos: ['web'], migrations: [], ...start },
  });
  ports.pullRequests.set(web, [mergedOn('2026-04-10')]);
  ports.pullRequests.set(outside, [mergedOn('2026-04-11', 2), mergedOn('2026-04-12', 3)]);
  const { pullRequests, localCache, autoSave, sprint, agentList } = ports;
  const worldPorts: WorldPorts = ports;
  return { pullRequests, localCache, autoSave, sprint, agentList, ports: worldPorts };
}
