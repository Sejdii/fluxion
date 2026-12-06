import { resolve } from 'node:path';
import {
  queryGitDashboard,
  queryLinesChanged,
  type GitHistorySource,
  type GitDashboardRequest,
  type GitRepositoryFinder,
  type LinesChangedRequest,
} from '@fluxion/core';
import type { RepositoryLocator } from './repository-selection.js';

interface GitAdapters {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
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

export function linesChanged(adapters: GitAdapters, repos: string[] | undefined, request: LinesChangedRequest) {
  const ports = { history: adapters.gitHistory, repositories: gitRepositories(adapters, repos) };
  return queryLinesChanged(ports, request, adapters.now());
}

export function gitDashboard(adapters: GitAdapters, repos: string[] | undefined, request: GitDashboardRequest) {
  const ports = { history: adapters.gitHistory, repositories: gitRepositories(adapters, repos) };
  return queryGitDashboard(ports, request, adapters.now());
}
