import { type DateRange, instantsCovering, utcDatesCovering } from '@fluxion/insight';
import { mergedWithin } from '../calendar/merged-within.js';
import type { Migration } from './migration.js';
import { NO_EXPORT_READER, type ExportReader } from './export-store.js';
import type {
  PullRequestActivity,
  PullRequestSource,
  RepositoryFinder,
  RepositoryRef,
} from '../source/pull-request-source.js';
import { findOnOneHost } from './hosts.js';
import type { Coverage } from '@fluxion/insight';
import { coverageOf } from './migration-coverage.js';
import { resolveHistories, type LocationRead, type MigrationFacts } from './migration.js';
import {
  countMergedAcross,
  pooledPullRequests,
  type LocatedPullRequest,
  type PooledReadListeners,
} from './pooled-reads.js';

export interface HistoryPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  migrations?: Migration[];
  exports?: ExportReader;
}

export interface SelectedHistory {
  repositories: RepositoryRef[];
  reads: LocationRead[];
  utcDatesOf(range: DateRange): DateRange;
  migration: MigrationFacts | null;
  locatedPullRequestsIn(range: DateRange, listeners?: PooledReadListeners): Promise<LocatedPullRequest[]>;
  pullRequestsIn(range: DateRange, listeners?: PooledReadListeners): Promise<PullRequestActivity[]>;
  countIn(range: DateRange): Promise<number>;
  coverageOf(span: DateRange): Coverage;
}

export async function selectedHistoryOf(ports: HistoryPorts, timeZone: string): Promise<SelectedHistory> {
  const { pullRequests: source, repositories: finder, migrations, exports = NO_EXPORT_READER } = ports;
  const repositories = await findOnOneHost(finder, migrations);
  const { histories, facts } = await resolveHistories({ source, exports }, repositories, migrations);
  const utcDatesOf = (range: DateRange): DateRange => utcDatesCovering(range, timeZone);
  const locatedPullRequestsIn: SelectedHistory['locatedPullRequestsIn'] = async (range, listeners) => {
    const merged = mergedWithin(range, timeZone);
    const pooled = await pooledPullRequests(source, histories, utcDatesOf(range), listeners);
    return pooled.filter(({ pullRequest }) => merged(pullRequest));
  };
  return {
    repositories,
    utcDatesOf,
    reads: histories.flatMap((history) => history.reads),
    migration: facts,
    locatedPullRequestsIn,
    pullRequestsIn: async (range, listeners) =>
      (await locatedPullRequestsIn(range, listeners)).map(({ pullRequest }) => pullRequest),
    countIn: (range) => countMergedAcross(source, histories, instantsCovering(range, timeZone)),
    coverageOf: (span) => coverageOf(histories, span),
  };
}
