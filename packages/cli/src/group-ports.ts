import { resolve } from 'node:path';
import type {
  AgentListSetting,
  ExportStore,
  GitHistorySource,
  GroupPorts,
  LocalCache,
  Migration,
  PullRequestSource,
  RepositoryOption,
  RepositoryFinder,
} from '@fluxion/core';
import type { RepositoryLocator } from './repository-selection.js';

export interface GroupPortsContext {
  pullRequests: PullRequestSource;
  gitHistory: GitHistorySource;
  localCache: LocalCache;
  agentList: AgentListSetting;
  locator: RepositoryLocator;
  migrations: Migration[];
  exportStore(): ExportStore;
  now(): Date;
}

export interface RequestedRepositories {
  finder: RepositoryFinder;
  options(): Promise<RepositoryOption[]>;
}

export function requestedOf(
  selection: {
    requested(repos: string[] | undefined): RepositoryFinder;
    optionsOf(repos: string[] | undefined): Promise<RepositoryOption[]>;
  },
  repos: string[] | undefined,
): RequestedRepositories {
  return { finder: selection.requested(repos), options: () => selection.optionsOf(repos) };
}

export function groupPortsOf(context: GroupPortsContext, repositories: RequestedRepositories): GroupPorts {
  return {
    pullRequests: context.pullRequests,
    repositories: repositories.finder,
    migrations: context.migrations,
    get exports() {
      return context.exportStore();
    },
    localCache: context.localCache,
    agentList: context.agentList,
    gitHistory: context.gitHistory,
    gitRepositories: {
      find: async () =>
        (await repositories.options()).map(({ path, name }) => ({
          path: resolve(context.locator.directory, path),
          name,
        })),
    },
    now: context.now,
  };
}

export interface GroupPortsAdapters {
  gitHistory: GitHistorySource;
  localCache: LocalCache;
  agentList: AgentListSetting;
  repositories: RepositoryLocator;
  exportStore(migrationPath?: string): ExportStore;
  now(): Date;
}

export function groupPortsContextOf(
  adapters: GroupPortsAdapters,
  pullRequests: PullRequestSource,
  migration: string | undefined,
  migrations: Migration[],
): GroupPortsContext {
  return {
    pullRequests,
    gitHistory: adapters.gitHistory,
    localCache: adapters.localCache,
    agentList: adapters.agentList,
    locator: adapters.repositories,
    migrations,
    exportStore: () => adapters.exportStore(migration),
    now: adapters.now,
  };
}
