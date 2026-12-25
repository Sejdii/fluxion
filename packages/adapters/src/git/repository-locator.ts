import type { RepositoryLocator } from '@fluxion/core';
import { findRepositories, locateRepositories } from './find-repositories.js';
import { folderPaths } from './folder-paths.js';
import { rememberedHosts } from './remembered-hosts.js';

export function repositoryLocator(directory: string, loadHosts: () => Promise<string[]>): RepositoryLocator {
  const hosts = rememberedHosts(loadHosts);
  return {
    ...folderPaths(directory),
    locate: (paths) => locateRepositories(directory, paths),
    identify: (paths) => hosts.using((load) => findRepositories(directory, load, paths)),
  };
}
