import type { RepositoryLocator } from '../../domain/index.js';
import { locateRepositories } from './find-repositories.js';
import { folderPaths } from './folder-paths.js';

export function repositoryLocator(directory: string): RepositoryLocator {
  return { ...folderPaths(directory), locate: (paths) => locateRepositories(directory, paths) };
}
