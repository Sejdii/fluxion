import { type DateRange, instantsCovering, type PeriodBucket, utcDatesCovering } from '@fluxion/insight';
import { mergedWithin } from '#src/domain/calendar/merged-within.ts';
import type { Migration } from '#src/domain/repositories/migration.ts';
import { NO_EXPORT_READER, type ExportReader } from '#src/domain/repositories/export-store.ts';
import type {
  PullRequestActivity,
  PullRequestSource,
  RepositoryFinder,
  RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import { findOnOneHost } from '#src/domain/repositories/hosts.ts';
import type { Coverage } from '@fluxion/insight';
import { coverageOf } from '#src/domain/repositories/migration-coverage.ts';
import { resolveHistories, type LocationRead, type MigrationFacts } from '#src/domain/repositories/migration.ts';
import {
  countMergedAcross,
  pooledPullRequests,
  type LocatedPullRequest,
  type PooledReadListeners,
} from '#src/domain/repositories/pooled-reads.ts';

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
  migration?: MigrationFacts;
  locatedPullRequestsIn(range: DateRange, listeners?: PooledReadListeners): Promise<LocatedPullRequest[]>;
  pullRequestsIn(range: DateRange, listeners?: PooledReadListeners): Promise<PullRequestActivity[]>;
  countIn(range: DateRange): Promise<number>;
  coverageOf(span: DateRange): Coverage;
  coverageOfPeriod(period: Pick<PeriodBucket<unknown>, 'span' | 'whole'>): Coverage;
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
    coverageOfPeriod: ({ span, whole }) => ({ ...coverageOf(histories, span), ...(whole ? {} : { partial: true }) }),
  };
}
