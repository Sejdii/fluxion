import type { AgentListSetting } from '@fluxion/people';
import type { LocalCacheReader } from '../caching/local-cache.js';
import type { DashboardPorts } from '../features/dashboard/dashboard-query.js';
import type { ExportReader } from '@fluxion/pull-requests';
import type { Migration } from '@fluxion/pull-requests';
import { selectRepositories, type RepositoryLocator, type RepositorySelection } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '@fluxion/pull-requests';
import type { PullRequestSource } from '@fluxion/pull-requests';
import { locatedRepositories, type MigrationSources } from '@fluxion/pull-requests';
import { NO_STARTING_VALUES, type StartingValues } from './pull-request-starting-values.js';

export interface PullRequestViewPorts extends Pick<MigrationSources, 'exportStore'> {
  fetchedActivity: PullRequestSource;
  repositories: RepositoryLocator & RepositoryIdentifier;
  localCache: LocalCacheReader;
  agentList: AgentListSetting;
  start?: StartingValues;
}

export type ViewedPorts = DashboardPorts & { migrations: Migration[]; exports: ExportReader };

export interface PullRequestView {
  selection: RepositorySelection;
  portsOf(repos: string[] | undefined): ViewedPorts;
}

export function pullRequestViewOf(ports: PullRequestViewPorts): PullRequestView {
  const { migrations, repos: startingRepos, migration } = ports.start ?? NO_STARTING_VALUES;
  const selection = selectRepositories(ports.repositories, startingRepos);
  return {
    selection,
    portsOf: (repos) => ({
      pullRequests: ports.fetchedActivity,
      repositories: locatedRepositories(ports.repositories, selection.chosen(repos)),
      migrations,
      get exports() {
        return ports.exportStore(migration);
      },
      localCache: ports.localCache,
      agentList: ports.agentList,
    }),
  };
}
