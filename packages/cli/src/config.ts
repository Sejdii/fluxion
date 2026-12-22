import { homedir } from 'node:os';
import {
  exportStore,
  fileAgentListSetting,
  fileAutoSaveSetting,
  fileDefaultPortSetting,
  fileLocalCache,
  fileSprintSetting,
  fluxionHome,
  githubAccess,
  GithubCliExecutor,
  findRepositories,
  GitHubPullRequestSource,
  gitHistorySource,
  locateRepositories,
  loggedInHosts,
  readMigrations,
} from '@fluxion/adapters';
import { composeRunners } from './composition.js';
import type { Runners } from './program.js';
import { rememberedHosts } from './remembered-hosts.js';

export function createRunners(directory: string, now: () => Date): Runners {
  const hosts = rememberedHosts(loggedInHosts);
  const home = fluxionHome(process.env, homedir());
  return composeRunners({
    pullRequests: new GitHubPullRequestSource(new GithubCliExecutor()),
    gitHistory: gitHistorySource,
    repositories: {
      directory,
      locate: (paths) => locateRepositories(directory, paths),
      identify: (paths) => hosts.using((loadHosts) => findRepositories(directory, loadHosts, paths)),
    },
    githubAccess,
    readMigrations: (path) => readMigrations(directory, path),
    exportStore: (migrationPath) => exportStore(directory, migrationPath),
    localCache: fileLocalCache(home),
    autoSave: fileAutoSaveSetting(home),
    defaultPort: fileDefaultPortSetting(home),
    sprint: fileSprintSetting(home),
    agentList: fileAgentListSetting(home),
    now,
  });
}
