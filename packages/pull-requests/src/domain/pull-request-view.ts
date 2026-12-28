import type { AgentListSetting } from '@fluxion/people';
import type { PublicHolidays } from '@fluxion/insight';
import type { LocalCacheReader } from '#src/domain/local-cache/local-cache.ts';
import type { HistoryPorts } from '#src/domain/repositories/selected-history.ts';
import type { ExportReader } from '#src/domain/repositories/export-store.ts';
import type { Migration } from '#src/domain/repositories/migration.ts';
import { selectRepositories, type RepositoryLocator, type RepositorySelection } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';
import type { PullRequestSource } from '#src/domain/source/pull-request-source.ts';
import { locatedRepositories, type MigrationSources } from '#src/domain/repository-selection.ts';
import { NO_STARTING_VALUES, type StartingValues } from '#src/domain/starting-values.ts';

export interface PullRequestViewPorts extends Pick<MigrationSources, 'exportStore'> {
  fetchedActivity: PullRequestSource;
  repositories: RepositoryLocator & RepositoryIdentifier;
  localCache: LocalCacheReader;
  agentList: AgentListSetting;
  publicHolidays: PublicHolidays;
  start?: StartingValues;
}

export interface ViewedPorts extends HistoryPorts {
  localCache: LocalCacheReader;
  agentList: AgentListSetting;
  publicHolidays: PublicHolidays;
  migrations: Migration[];
  exports: ExportReader;
}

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
      publicHolidays: ports.publicHolidays,
    }),
  };
}
