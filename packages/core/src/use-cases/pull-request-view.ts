import type { AgentListSetting } from '../agent-list.js';
import type { LocalCacheReader } from '../caching/local-cache.js';
import type { DashboardPorts } from '../features/dashboard/dashboard-query.js';
import type { ExportReader } from '../repositories/export-store.js';
import type { Migration } from '../repositories/migration.js';
import { selectRepositories, type RepositoryLocator, type RepositorySelection } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '../source/repository-identifier.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { locatedRepositories, type MigrationSources } from './repository-selection.js';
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
