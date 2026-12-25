import type { GitHistorySource, RepositoryLocator } from '@fluxion/core';

export function gitProblems({
  gitHistory,
  repositories,
}: {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
}): Pick<GitHistorySource, 'problemWith'> {
  return { problemWith: (path) => gitHistory.problemWith(repositories.resolve(path)) };
}
