import {
  queryGitMetric,
  type AgentListSetting,
  type GitHistorySource,
  type GitRepositoryFinder,
  type GitMetricRequest,
  type RepositoryLocator,
} from '@fluxion/core';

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
        path: repositories.resolve(path),
        name,
      })),
  };
}

export function gitProblems({ gitHistory, repositories }: GitAdapters): Pick<GitHistorySource, 'problemWith'> {
  return { problemWith: (path) => gitHistory.problemWith(repositories.resolve(path)) };
}

export function gitMetric(adapters: GitAdapters, repos: string[] | undefined, request: GitMetricRequest) {
  const ports = {
    history: adapters.gitHistory,
    repositories: gitRepositories(adapters, repos),
    agentList: adapters.agentList,
  };
  return queryGitMetric(ports, request, adapters.now());
}
