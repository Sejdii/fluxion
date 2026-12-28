import type { AutoSaveSetting } from '#src/domain/local-cache/auto-save.ts';
import type { CachingPullRequestSource } from '#src/domain/local-cache/caching-pull-request-source.ts';
import type { LocalCache } from '#src/domain/local-cache/local-cache.ts';
import { queryLocalCacheCoverage, type LocalCacheCoverage } from '#src/domain/local-cache/local-cache-coverage.ts';
import { clearLocalCache, type ClearedLocalCache } from '#src/domain/local-cache/clear-local-cache.ts';
import {
  localCacheStatus,
  type LocalCacheStorage,
  type LocalCacheSummary,
} from '#src/domain/local-cache/local-cache-status.ts';
import { saveRangeToLocalCache, type SaveOutcome } from '#src/domain/local-cache/save-range.ts';
import type { PullRequestSource, RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import { queryResolverOf, type DashboardQuery, type QueryResolverPorts } from '@fluxion/insight';
import { pullRequestViewOf, type PullRequestView, type PullRequestViewPorts } from '#src/domain/pull-request-view.ts';
import { locatedRepositories, migrationPorts, type MigrationSources } from '#src/domain/repository-selection.ts';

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
  const request = await queryResolverOf(ports)(query);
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
