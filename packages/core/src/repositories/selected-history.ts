import type { DateRange } from '../calendar/date-range.js';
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
  migration: MigrationFacts | null;
  pullRequestsIn(range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]>;
  countIn(range: DateRange): Promise<number>;
  coverageOf(span: DateRange): Coverage;
}

export async function selectedHistoryOf({ pullRequests: source, repositories: finder, migrations, exports = NO_EXPORT_READER }: MetricPorts): Promise<SelectedHistory> {
  const repositories = await findOnOneHost(finder, migrations);
  const { histories, facts } = await resolveHistories({ source, exports }, repositories, migrations);
  return {
    repositories,
    reads: histories.flatMap((history) => history.reads),
    migration: facts,
    pullRequestsIn: (range, onMonthFetched) => pooledPullRequests(source, histories, range, onMonthFetched),
    countIn: (range) => countMergedAcross(source, histories, range),
    coverageOf: (span) => coverageOf(histories, span),
  };
}
