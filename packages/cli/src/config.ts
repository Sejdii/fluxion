import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GithubCliExecutor, GitHubPullRequestSource, findRepositories, locateRepositories, loggedInHosts, readMigrations } from '@fluxion/adapters';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryPullRequestSource,
  explainPullRequest,
  queryDashboard,
  queryPullRequestCount,
  queryMetric,
  type MetricPorts,
  type RepositoryOption,
  displayName,
  type PullRequestSource,
  UsageError,
  type RepositoryFinder,
  type WorkSchedule,
  type Migration,
} from '@fluxion/core';
import { createDashboardApp, type DashboardUseCase } from './http/dashboard-app.js';
import { openBrowser, startServer, type RunningServer } from './http/serve.js';
import type { Runners } from './program.js';
import { rememberedHosts, type RememberedHosts } from './remembered-hosts.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));
const FREE_PORT = 0;

function cachingSource(source: PullRequestSource): CachingPullRequestSource {
  return new CachingPullRequestSource(source, new InMemoryCache());
}

interface RepositorySelection {
  finder(repos: string[] | undefined): RepositoryFinder;
  options(): Promise<RepositoryOption[]>;
}

function dashboardUseCase(pullRequests: CachingPullRequestSource, selection: RepositorySelection, now: () => Date, starting: { repos?: string[] | undefined; workSchedule?: WorkSchedule | undefined; migrations: Migration[] }): DashboardUseCase {
  const portsFor = (repos: string[] | undefined): MetricPorts => ({ pullRequests, repositories: selection.finder(repos ?? starting.repos), migrations: starting.migrations });
  return {
    repositories: selection.options,
    count: ({ repos, ...query }) => queryPullRequestCount(portsFor(repos), query, now()),
    query: ({ repos, workSchedule, ...query }, onProgress) => {
      const schedule = workSchedule === undefined ? starting.workSchedule : workSchedule;
      return queryDashboard(portsFor(repos), { family: 'pr', ...query, ...(schedule ? { workSchedule: schedule } : {}) }, now(), onProgress);
    },
    refresh: () => pullRequests.clear(),
  };
}

export interface InMemoryDashboard {
  source: InMemoryPullRequestSource;
  server: Promise<RunningServer>;
  refresh(): Promise<void>;
}

export function startInMemoryDashboard(finder: RepositoryFinder, now: () => Date, migrations: Migration[] = []): InMemoryDashboard {
  const source = new InMemoryPullRequestSource();
  const options = async (): Promise<RepositoryOption[]> => (await finder.find()).map((repository) => ({ path: repository.name, name: displayName(repository), host: repository.host }));
  const selecting = (selected: string[] | undefined): RepositoryFinder => ({
    find: async () => (await finder.find()).filter((repository) => !selected || selected.includes(repository.name)),
  });
  const useCase = dashboardUseCase(cachingSource(source), { finder: selecting, options }, now, { migrations });
  return { source, server: startServer(createDashboardApp(useCase, WEB_ROOT), FREE_PORT), refresh: () => useCase.refresh() };
}

function withinDirectory(directory: string, repos: string[] | undefined): string[] | undefined {
  repos?.forEach((path) => {
    const fromDirectory = relative(directory, resolve(directory, path));
    if (fromDirectory.startsWith('..') || isAbsolute(fromDirectory)) throw new UsageError(`Repository "${path}" is outside ${directory}`);
  });
  return repos;
}

interface Workspace {
  directory: string;
  now: () => Date;
  pullRequests: CachingPullRequestSource;
  hosts: RememberedHosts;
}

function finderFor({ directory, hosts }: Workspace, repos: string[] | undefined): RepositoryFinder {
  return { find: () => hosts.using((loadHosts) => findRepositories(directory, loadHosts, repos)) };
}

function serveDashboard(workspace: Workspace): Runners['serve'] {
  const { directory, now, pullRequests, hosts } = workspace;
  return async ({ port, open, repos, workSchedule, migration }) => {
    const migrations = await readMigrations(directory, migration);
    const options = async (): Promise<RepositoryOption[]> =>
      (await hosts.using((loadHosts) => locateRepositories(directory, loadHosts, repos))).map(({ path, repository }) => ({ path, name: displayName(repository), host: repository.host }));
    const finder = (selected: string[] | undefined): RepositoryFinder => finderFor(workspace, withinDirectory(directory, selected));
    const app = createDashboardApp(dashboardUseCase(pullRequests, { finder, options }, now, { repos, workSchedule, migrations }), WEB_ROOT);
    const { url } = await startServer(app, port ?? FREE_PORT);
    if (open) openBrowser(url);
    return url;
  };
}

export function createRunners(directory: string, now: () => Date): Runners {
  const pullRequests = cachingSource(new GitHubPullRequestSource(new GithubCliExecutor()));
  const workspace: Workspace = { directory, now, pullRequests, hosts: rememberedHosts(loggedInHosts) };
  const portsFor = (repos: string[] | undefined): MetricPorts => ({ pullRequests, repositories: finderFor(workspace, repos) });
  return {
    metric: async ({ repos, migration, ...request }) => queryMetric({ ...portsFor(repos), migrations: await readMigrations(directory, migration) }, request, now()),
    explain: ({ repos, ...request }) => explainPullRequest(portsFor(repos), request),
    serve: serveDashboard(workspace),
  };
}
