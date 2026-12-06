import { fileURLToPath } from 'node:url';
import {
  autoSaving,
  BUILT_IN_PORT,
  CachingPullRequestSource,
  clearLocalCache,
  InMemoryCache,
  localCacheStatus,
  explainPullRequest,
  exportFormerHistory,
  groupAvailability,
  queryDashboard,
  queryLocalCacheCoverage,
  queryMetric,
  queryPullRequestCount,
  saveRangeToLocalCache,
  type AutoSaveSetting,
  type DefaultPort,
  type DefaultPortSetting,
  type DamagedEntries,
  type DashboardPorts,
  type DashboardRequest,
  type ExportStore,
  type GitHistorySource,
  type GithubAccess,
  type LocalCache,
  type MetricPorts,
  type Migration,
  type PullRequestSource,
  type RepositoryFinder,
  type WorkSchedule,
} from '@fluxion/core';
import {
  createDashboardApp,
  type DashboardQuery,
  type DashboardUseCase,
  type GroupsQuery,
  type LocalCacheUseCase,
} from './http/dashboard-app.js';
import { sessionCached } from './session-cached.js';
import { gitDashboard, gitProblems, linesChanged } from './git-history.js';
import { openBrowser, startServer, type RunningServer } from './http/serve.js';
import type { PortRunners, Runners, ServeRequest } from './program.js';
import { locatedRepositories, dashboardRepositories, type RepositoryLocator } from './repository-selection.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));
const FREE_PORT = 0;

export interface Adapters {
  pullRequests: PullRequestSource;
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  githubAccess(): Promise<GithubAccess>;
  readMigrations(path?: string): Promise<Migration[]>;
  exportStore(migrationPath?: string): ExportStore;
  localCache: LocalCache;
  autoSave: AutoSaveSetting;
  defaultPort: DefaultPortSetting;
  now(): Date;
}

export type DashboardStart = Pick<ServeRequest, 'repos' | 'workSchedule' | 'migration'>;

function cachingSource({ pullRequests, now, localCache, autoSave: setting }: Adapters): CachingPullRequestSource {
  return new CachingPullRequestSource(pullRequests, new InMemoryCache(), now, autoSaving(localCache, setting));
}

function withDamaged<T extends object>(
  result: T,
  pullRequests: CachingPullRequestSource,
): T & { damaged?: DamagedEntries[] } {
  const damaged = pullRequests.takeDamagedEntries();
  return damaged.length === 0 ? result : { ...result, damaged };
}

function scheduleFor(
  start: DashboardStart,
  requested: WorkSchedule | null | undefined,
): { workSchedule?: WorkSchedule } {
  const schedule = requested === undefined ? start.workSchedule : requested;
  return schedule ? { workSchedule: schedule } : {};
}

type LocalCachePorts = DashboardPorts & { localCache: LocalCache };

interface DashboardRequests {
  selection: ReturnType<typeof dashboardRepositories>;
  portsFor(repositories: RepositoryFinder): LocalCachePorts;
  scheduleOf(requested: WorkSchedule | null | undefined): { workSchedule?: WorkSchedule };
  requestOf(query: DashboardQuery): { ports: LocalCachePorts; request: DashboardRequest };
}

function dashboardRequests(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
  migrations: Migration[],
): DashboardRequests {
  const selection = dashboardRepositories(adapters.repositories, start.repos);
  const portsFor = (repositories: RepositoryFinder) => ({
    pullRequests,
    repositories,
    migrations,
    exports: adapters.exportStore(start.migration),
    localCache: adapters.localCache,
  });
  const scheduleOf = (requested: WorkSchedule | null | undefined) => scheduleFor(start, requested);
  const requestOf = ({ repos, workSchedule, ...query }: DashboardQuery) => ({
    ports: portsFor(selection.requested(repos)),
    request: { family: 'pr', ...query, ...scheduleOf(workSchedule) },
  });
  return { selection, portsFor, scheduleOf, requestOf };
}

type StorageUseCase = Pick<LocalCacheUseCase, 'storage' | 'deleteRepository' | 'deleteAll'>;

function storageUseCase({ localCache, autoSave }: Adapters): StorageUseCase {
  const storage = async () => ({ ...(await localCacheStatus(localCache)), autoSave: await autoSave.isOn() });
  return {
    storage,
    deleteRepository: async (repository) => {
      await clearLocalCache(localCache, repository);
      return storage();
    },
    deleteAll: async () => {
      await clearLocalCache(localCache);
      return storage();
    },
  };
}

function localCacheUseCase(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  { requestOf }: DashboardRequests,
): LocalCacheUseCase {
  const { now } = adapters;
  const status = async () => ({
    autoSave: await adapters.autoSave.isOn(),
    bytes: (await localCacheStatus(adapters.localCache)).bytes,
  });
  return {
    ...storageUseCase(adapters),
    status,
    turnAutoSave: async (on) => {
      await adapters.autoSave.turn(on);
      if (on) await pullRequests.saveFetchedMonths();
      return status();
    },
    saveRange: async (query) => {
      const { ports, request } = requestOf(query);
      const { since, until, workSchedule } = request;
      await saveRangeToLocalCache(ports, { since, until, timeZone: workSchedule?.timeZone }, now());
      return queryLocalCacheCoverage(ports, request, now());
    },
  };
}

function groupsOf(
  adapters: Adapters,
  { selection }: DashboardRequests,
  github: ReturnType<typeof sessionCached<GithubAccess>>,
): DashboardUseCase['groups'] {
  return async ({ repos, refresh }: GroupsQuery) => {
    if (refresh) github.clear();
    return groupAvailability(await selection.optionsOf(repos), github.get, gitProblems(adapters));
  };
}

function gitHistoryOf(
  adapters: Adapters,
  { selection, scheduleOf }: DashboardRequests,
): DashboardUseCase['gitHistory'] {
  return async ({ repos, workSchedule, since, until, period }) => {
    const paths = (await selection.optionsOf(repos)).map(({ path }) => path);
    return gitDashboard(adapters, paths, { period, since, until, ...scheduleOf(workSchedule) });
  };
}

function dashboardUseCase(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
  migrations: Migration[],
): DashboardUseCase {
  const { now } = adapters;
  const requests = dashboardRequests(adapters, pullRequests, start, migrations);
  const github = sessionCached(adapters.githubAccess);
  const { selection, portsFor, scheduleOf, requestOf } = requests;
  return {
    localCache: localCacheUseCase(adapters, pullRequests, requests),
    timeZone: start.workSchedule?.timeZone ?? null,
    repositories: selection.options,
    count: async ({ repos, workSchedule, ...query }) =>
      queryPullRequestCount(portsFor(selection.requested(repos)), { ...query, ...scheduleOf(workSchedule) }, now()),
    query: async (query, onProgress) => {
      const { ports, request } = requestOf(query);
      return withDamaged(await queryDashboard(ports, request, now(), onProgress), pullRequests);
    },
    gitHistory: gitHistoryOf(adapters, requests),
    groups: groupsOf(adapters, requests, github),
    refresh: () => {
      github.clear();
      return pullRequests.clear();
    },
  };
}

async function loadDashboard(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
): Promise<DashboardUseCase> {
  return dashboardUseCase(adapters, pullRequests, start, await adapters.readMigrations(start.migration));
}

export function composeDashboard(adapters: Adapters, start: DashboardStart): Promise<DashboardUseCase> {
  return loadDashboard(adapters, cachingSource(adapters), start);
}

export type StartDashboard = (dashboard: DashboardUseCase, port: number) => Promise<RunningServer>;

export function startDashboard(dashboard: DashboardUseCase, port = FREE_PORT): Promise<RunningServer> {
  return startServer(createDashboardApp(dashboard, WEB_ROOT), port);
}

async function migrationPorts(
  adapters: Adapters,
  migration: string | undefined,
): Promise<{ migrations: Migration[]; exports: ExportStore }> {
  return { migrations: await adapters.readMigrations(migration), exports: adapters.exportStore(migration) };
}

async function hostPorts(adapters: Adapters, repos: string[] | undefined, migration: string | undefined) {
  return {
    pullRequests: adapters.pullRequests,
    repositories: locatedRepositories(adapters.repositories, repos),
    ...(await migrationPorts(adapters, migration)),
  };
}

function portOf(defaultPort: DefaultPort | undefined): number {
  if (defaultPort === undefined) return BUILT_IN_PORT;
  return defaultPort === 'random' ? FREE_PORT : defaultPort;
}

function portRunners(setting: DefaultPortSetting): PortRunners {
  return {
    showDefaultPort: async () => {
      const port = await setting.get();
      return { port: port ?? BUILT_IN_PORT, builtIn: port === undefined };
    },
    setDefaultPort: (port) => setting.set(port),
    resetDefaultPort: () => setting.reset(),
  };
}

function serveRunner(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: StartDashboard,
): Runners['serve'] {
  return async ({ port, open, ...startOptions }) => {
    const chosen = port ?? portOf(await adapters.defaultPort.get());
    const { url } = await start(await loadDashboard(adapters, pullRequests, startOptions), chosen);
    if (open) openBrowser(url);
    return url;
  };
}

export function composeRunners(adapters: Adapters, start: StartDashboard = startDashboard): Runners {
  const { repositories, now } = adapters;
  const pullRequests = cachingSource(adapters);
  const portsFor = (repos: string[] | undefined): MetricPorts => ({
    pullRequests,
    repositories: locatedRepositories(repositories, repos),
  });
  return {
    metric: async ({ repos, migration, part, ...request }) => {
      if (request.family === 'git') return linesChanged(adapters, repos, { ...request, part });
      const ports = { ...portsFor(repos), ...(await migrationPorts(adapters, migration)) };
      return withDamaged(await queryMetric(ports, request, now()), pullRequests);
    },
    explain: ({ repos, ...request }) => explainPullRequest(portsFor(repos), request),
    exportHistory: async ({ repos, migration, force }, report) =>
      exportFormerHistory(await hostPorts(adapters, repos, migration), { force }, now(), report),
    saveToLocalCache: async ({ repos, migration, since, until, force }, report) => {
      const ports = { ...(await hostPorts(adapters, repos, migration)), localCache: adapters.localCache };
      return saveRangeToLocalCache(ports, { since, until, force }, now(), report);
    },
    localCacheStatus: () => localCacheStatus(adapters.localCache),
    clearLocalCache: (repository) => clearLocalCache(adapters.localCache, repository),
    turnAutoSave: (on) => adapters.autoSave.turn(on),
    ...portRunners(adapters.defaultPort),
    serve: serveRunner(adapters, pullRequests, start),
  };
}
