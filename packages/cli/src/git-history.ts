import { resolve } from 'node:path';
import {
  queryGitMetric,
  type AgentListSetting,
  type GitHistorySource,
  type GitRepositoryFinder,
  type GitMetricRequest,
} from '@fluxion/core';
import type { RepositoryLocator } from './repository-selection.js';

interface GitAdapters {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: AgentListSetting;
  now(): Date;
}

function gitRepositories({ repositories }: GitAdapters, paths: string[] | undefined): GitRepositoryFinder {
  return {
    find: async () =>
      (await repositories.locate(paths)).map(({ path, name }) => ({
        path: resolve(repositories.directory, path),
        name,
      })),
  };
}

export function gitProblems({ gitHistory, repositories }: GitAdapters): Pick<GitHistorySource, 'problemWith'> {
  return { problemWith: (path) => gitHistory.problemWith(resolve(repositories.directory, path)) };
}

export function gitMetric(adapters: GitAdapters, repos: string[] | undefined, request: GitMetricRequest) {
  const ports = {
    history: adapters.gitHistory,
    repositories: gitRepositories(adapters, repos),
    agentList: adapters.agentList,
  };
  return queryGitMetric(ports, request, adapters.now());
}
