import type { RepositoryLocator } from '#src/domain/index.ts';
import { locateRepositories } from '#src/adapters/git/find-repositories.ts';
import { folderPaths } from '#src/adapters/git/folder-paths.ts';

export function repositoryLocator(directory: string): RepositoryLocator {
  return { ...folderPaths(directory), locate: (paths) => locateRepositories(directory, paths) };
}
