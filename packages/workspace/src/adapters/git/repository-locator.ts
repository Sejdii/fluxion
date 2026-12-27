import type { RepositoryLocator } from '../../domain/index.ts';
import { locateRepositories } from './find-repositories.ts';
import { folderPaths } from './folder-paths.ts';

export function repositoryLocator(directory: string): RepositoryLocator {
  return { ...folderPaths(directory), locate: (paths) => locateRepositories(directory, paths) };
}
