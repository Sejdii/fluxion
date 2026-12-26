import type { CachingPullRequestSource } from '../caching/caching-pull-request-source.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';
import { queryPullRequestCount, type PullRequestCount } from '../features/count/count-query.js';
import type { ProgressListener } from '../features/dashboard/dashboard-progress.js';
import { UsageError } from '../errors.js';
import {
  groupAvailability,
  groupOf,
  type GithubAccess,
  type GroupAvailability,
  type GroupPorts,
} from '../metric-groups.js';
import type { GroupResult } from '../group-result.js';
import type { RepositoryOption } from '../repositories/repository-locator.js';
import type { GitHistorySource } from '../source/git-history-source.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { dashboardViewOf, type DashboardQuery, type DashboardView, type DashboardViewPorts } from './dashboard-view.js';
import { gitProblemsIn, gitRepositoriesOf } from './git-repositories.js';
import { sessionCached } from './session-cached.js';

export interface CountQuery {
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
}

export interface GroupsQuery {
  repos?: string[];
  refresh: boolean;
}

export interface DashboardUseCases {
  timeZone: string | null;
  read(groupId: string, query: DashboardQuery, onProgress?: ProgressListener): Promise<GroupResult>;
  count(query: CountQuery): Promise<PullRequestCount>;
  groups(query: GroupsQuery): Promise<GroupAvailability[]>;
  repositories(): Promise<RepositoryOption[]>;
  refresh(): Promise<void>;
}

export interface DashboardUseCasePorts extends DashboardViewPorts {
  fetchedActivity: PullRequestSource & Pick<CachingPullRequestSource, 'clear'>;
  gitHistory: GitHistorySource;
  githubAccess(): Promise<GithubAccess>;
  now(): Date;
}

function groupPortsOf(ports: DashboardUseCasePorts, view: DashboardView, repos: string[] | undefined): GroupPorts {
  return Object.assign(view.portsOf(repos), {
    gitHistory: ports.gitHistory,
    gitRepositories: gitRepositoriesOf(ports.repositories, () => view.selection.optionsOf(repos)),
    now: () => ports.now(),
  });
}

function readOf(ports: DashboardUseCasePorts, view: DashboardView): DashboardUseCases['read'] {
  return async (groupId, { repos, ...query }, onProgress) => {
    const group = groupOf(groupId);
    if (!group) throw new UsageError(`Unknown metric group "${groupId}"`);
    const request = await view.requestOf(query);
    return group.read(request, groupPortsOf(ports, view, repos), onProgress);
  };
}

export function createDashboardUseCases(ports: DashboardUseCasePorts): DashboardUseCases {
  const view = dashboardViewOf(ports);
  const github = sessionCached(() => ports.githubAccess());
  const git = gitProblemsIn(ports.repositories, ports.gitHistory);
  return {
    timeZone: ports.start?.workSchedule?.timeZone ?? null,
    read: readOf(ports, view),
    count: async ({ repos, workSchedule, ...query }) =>
      queryPullRequestCount(view.portsOf(repos), { ...query, ...view.scheduleOf(workSchedule) }, ports.now()),
    groups: async ({ repos, refresh }) => {
      if (refresh) github.clear();
      return groupAvailability(await view.selection.optionsOf(repos), github.get, git);
    },
    repositories: view.selection.options,
    refresh: () => {
      github.clear();
      return ports.fetchedActivity.clear();
    },
  };
}
