import type { AutoSaveSetting } from '../caching/auto-save.js';
import type { CachingPullRequestSource } from '../caching/caching-pull-request-source.js';
import type { LocalCache } from '../caching/local-cache.js';
import { queryLocalCacheCoverage } from '../features/dashboard/dashboard-query.js';
import type { LocalCacheCoverage } from '../features/dashboard/local-cache-coverage.js';
import { clearLocalCache, type ClearedLocalCache } from '../features/local-cache-storage/clear-local-cache.js';
import {
  localCacheStatus,
  type LocalCacheStorage,
  type LocalCacheSummary,
} from '../features/local-cache-storage/local-cache-status.js';
import { saveRangeToLocalCache, type SaveOutcome } from '../features/save-range/save-range.js';
import type { PullRequestSource, RepositoryRef } from '../source/pull-request-source.js';
import { queryResolverOf, type DashboardQuery, type QueryResolverPorts } from './query-resolver.js';
import { pullRequestViewOf, type PullRequestView, type PullRequestViewPorts } from './pull-request-view.js';
import { locatedRepositories, migrationPorts, type MigrationSources } from './repository-selection.js';

export interface RangeToSave {
  since?: string;
  until?: string;
  repos?: string[];
  migration?: string;
  force: boolean;
}

export interface LocalCacheUseCases {
  status(): Promise<LocalCacheSummary>;
  storage(): Promise<LocalCacheStorage>;
  clear(repository?: RepositoryRef): Promise<ClearedLocalCache>;
  turnAutoSave(on: boolean): Promise<void>;
  saveRange(range: RangeToSave, report: (outcome: SaveOutcome) => void): Promise<SaveOutcome[]>;
  saveViewedRange(query: DashboardQuery): Promise<LocalCacheCoverage>;
}

export interface LocalCacheUseCasePorts
  extends PullRequestViewPorts, Pick<QueryResolverPorts, 'sprint'>, MigrationSources {
  pullRequests: PullRequestSource;
  fetchedActivity: PullRequestSource & Pick<CachingPullRequestSource, 'saveFetchedMonths'>;
  localCache: LocalCache;
  autoSave: AutoSaveSetting;
  now(): Date;
}

async function saveRangeOf(
  ports: LocalCacheUseCasePorts,
  { repos, migration, since, until, force }: RangeToSave,
  report: (outcome: SaveOutcome) => void,
): Promise<SaveOutcome[]> {
  const rangePorts = {
    pullRequests: ports.pullRequests,
    repositories: locatedRepositories(ports.repositories, repos),
    localCache: ports.localCache,
    ...(await migrationPorts(ports, migration)),
  };
  return saveRangeToLocalCache(rangePorts, { since, until, force }, ports.now(), report);
}

async function saveViewedRangeOf(
  ports: LocalCacheUseCasePorts,
  view: PullRequestView,
  { repos, ...query }: DashboardQuery,
): Promise<LocalCacheCoverage> {
  const viewPorts = view.portsOf(repos);
  const request = { family: 'pr', ...(await queryResolverOf(ports)(query)) };
  const { since, until, workSchedule: schedule } = request;
  await saveRangeToLocalCache(
    { ...viewPorts, localCache: ports.localCache },
    { since, until, timeZone: schedule?.timeZone },
    ports.now(),
  );
  return queryLocalCacheCoverage(viewPorts, request, ports.now());
}

export function createLocalCacheUseCases(ports: LocalCacheUseCasePorts): LocalCacheUseCases {
  const { localCache, autoSave } = ports;
  const view = pullRequestViewOf(ports);
  return {
    status: async () => ({ autoSave: await autoSave.isOn(), bytes: (await localCacheStatus(localCache)).bytes }),
    storage: async () => ({ ...(await localCacheStatus(localCache)), autoSave: await autoSave.isOn() }),
    clear: (repository) => clearLocalCache(localCache, repository),
    turnAutoSave: async (on) => {
      await autoSave.turn(on);
      if (on) await ports.fetchedActivity.saveFetchedMonths();
    },
    saveRange: (range, report) => saveRangeOf(ports, range, report),
    saveViewedRange: (query) => saveViewedRangeOf(ports, view, query),
  };
}
