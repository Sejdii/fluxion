import type { DateRange } from '../calendar/date-range.js';
import { mergedWithin } from '../calendar/merged-within.js';
import { instantsCovering, utcDatesCovering } from '../calendar/time-zone.js';
import type { MetricPorts } from '../metric-ports.js';
import { NO_EXPORT_READER } from './export-store.js';
import type { PullRequestActivity, RepositoryRef } from '../source/pull-request-source.js';
import { findOnOneHost } from './hosts.js';
import { coverageOf, type Coverage } from './migration-coverage.js';
import { resolveHistories, type LocationRead, type MigrationFacts } from './migration.js';
import { countMergedAcross, pooledPullRequests, type ReadMonthListener } from './pooled-reads.js';

export interface SelectedHistory {
  repositories: RepositoryRef[];
  reads: LocationRead[];
  utcDatesOf(range: DateRange): DateRange;
  migration: MigrationFacts | null;
  pullRequestsIn(range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]>;
  countIn(range: DateRange): Promise<number>;
  coverageOf(span: DateRange): Coverage;
}

export async function selectedHistoryOf(ports: MetricPorts, timeZone: string): Promise<SelectedHistory> {
  const { pullRequests: source, repositories: finder, migrations, exports = NO_EXPORT_READER } = ports;
  const repositories = await findOnOneHost(finder, migrations);
  const { histories, facts } = await resolveHistories({ source, exports }, repositories, migrations);
  const utcDatesOf = (range: DateRange): DateRange => utcDatesCovering(range, timeZone);
  return {
    repositories,
    utcDatesOf,
    reads: histories.flatMap((history) => history.reads),
    migration: facts,
    pullRequestsIn: async (range, onMonthFetched) =>
      (await pooledPullRequests(source, histories, utcDatesOf(range), onMonthFetched)).filter(
        mergedWithin(range, timeZone),
      ),
    countIn: (range) => countMergedAcross(source, histories, instantsCovering(range, timeZone)),
    coverageOf: (span) => coverageOf(histories, span),
  };
}
