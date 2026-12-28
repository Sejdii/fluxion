import { homedir } from 'node:os';
import { fileSprintSetting } from '#src/sprint-setting.ts';
import {
  exportStore,
  githubRepositories,
  GitHubPullRequestSource,
  readMigrations,
  fileAutoSaveSetting,
  fileLocalCache,
} from '@fluxion/pull-requests/adapters';
import { githubAccess, GithubCliExecutor, loggedInHosts } from '@fluxion/github';
import { gitHistorySource } from '@fluxion/git-history/adapters';
import { bundledPublicHolidays } from '@fluxion/insight/adapters';
import { fileAgentListSetting } from '@fluxion/people/adapters';
import { fileDefaultPortSetting, fluxionHome, repositoryLocator, settingsFile } from '@fluxion/workspace/adapters';
import { composeCli } from '#src/composition.ts';
import type { CliDependencies } from '#src/program.ts';

export function createCli(directory: string, now: () => Date): CliDependencies {
  const home = fluxionHome(process.env, homedir());
  const holidays = bundledPublicHolidays();
  return composeCli({
    pullRequests: new GitHubPullRequestSource(new GithubCliExecutor()),
    gitHistory: gitHistorySource,
    repositories: { ...repositoryLocator(directory), ...githubRepositories(directory, loggedInHosts) },
    githubAccess,
    readMigrations: (path) => readMigrations(directory, path),
    exportStore: (migrationPath) => exportStore(directory, migrationPath),
    localCache: fileLocalCache(home),
    autoSave: fileAutoSaveSetting(home),
    defaultPort: fileDefaultPortSetting(home),
    sprint: fileSprintSetting(home),
    publicHolidays: holidays,
    holidayPlaces: holidays,
    agentList: fileAgentListSetting(settingsFile(home)),
    now,
  });
}
