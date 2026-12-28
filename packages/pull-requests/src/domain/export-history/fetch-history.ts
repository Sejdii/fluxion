import { mapWithConcurrency } from '#src/domain/concurrency.ts';
import { type DateRange, EARLIEST_DATE, instantsCovering, UTC } from '@fluxion/insight';
import { monthChunks } from '#src/domain/calendar/month-chunks.ts';
import type { PullRequestActivity, PullRequestSource, RepositoryRef } from '#src/domain/source/pull-request-source.ts';

const MAX_CONCURRENT_MONTHS = 3;
const YEAR_LENGTH = 4;

function notAfter(span: DateRange, until: string): DateRange {
  return { since: span.since, until: span.until < until ? span.until : until };
}

function yearsThrough(until: string): DateRange[] {
  const first = Number(EARLIEST_DATE.slice(0, YEAR_LENGTH));
  const count = Number(until.slice(0, YEAR_LENGTH)) - first + 1;
  return Array.from({ length: count }, (_, index) =>
    notAfter({ since: `${first + index}-01-01`, until: `${first + index}-12-31` }, until),
  );
}

async function monthsWithHistory(
  source: PullRequestSource,
  repository: RepositoryRef,
  until: string,
): Promise<DateRange[]> {
  const years = yearsThrough(until);
  const counts = await mapWithConcurrency(years, MAX_CONCURRENT_MONTHS, (year) =>
    source.countMergedPullRequests(repository, instantsCovering(year, UTC)),
  );
  return years
    .filter((_, index) => counts[index] !== 0)
    .flatMap((year) => monthChunks(year).map((month) => notAfter(month, year.until)));
}

export async function wholeHistory(
  source: PullRequestSource,
  repository: RepositoryRef,
  until: string,
): Promise<PullRequestActivity[]> {
  const months = await monthsWithHistory(source, repository, until);
  const fetched = await mapWithConcurrency(months, MAX_CONCURRENT_MONTHS, (month) =>
    source.mergedPullRequests(repository, month),
  );
  return fetched.flat();
}
