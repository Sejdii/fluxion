import type { Cache } from './cache.js';
import { mapWithConcurrency } from './concurrency.js';
import { isoDate } from '../calendar/dates.js';
import { mergedWithin } from '../calendar/merged-within.js';
import { monthChunks, monthHasEnded } from '../calendar/month-chunks.js';
import { NO_LOCAL_MONTHS, type LocalMonths } from './auto-save.js';
import { DamagedEntryLog, type DamagedEntries } from './damaged-entries.js';
import { overlapOf } from '../calendar/read-window.js';
import {
  repositoryKey,
  type FetchedPullRequest,
  type MonthListener,
  type PullRequestActivity,
  type PullRequestSource,
  type RepositoryRef,
} from '../source/pull-request-source.js';
import type { DateRange, InstantRange, ReadWindow } from '../calendar/date-range.js';

export const IN_PROGRESS_TTL_MINUTES = 30;
const MAX_CONCURRENT_MONTHS = 3;
const MINUTE_MS = 60 * 1000;

interface CachedMonth {
  fetchedAt: number;
  pullRequests: PullRequestActivity[];
}

function cacheKey(repository: RepositoryRef, month: DateRange): string {
  return `${repositoryKey(repository)}|${month.since}..${month.until}`;
}

export class CachingPullRequestSource implements PullRequestSource {
  private readonly inFlight = new Map<string, Promise<PullRequestActivity[]>>();
  private generation = 0;
  private readonly damaged = new DamagedEntryLog();

  constructor(
    private readonly source: PullRequestSource,
    private readonly cache: Cache<CachedMonth>,
    private readonly now: () => Date = () => new Date(),
    private readonly localMonths: LocalMonths = NO_LOCAL_MONTHS,
  ) {}

  async mergedPullRequests(
    repository: RepositoryRef,
    range: DateRange,
    onMonthFetched?: MonthListener,
    window: ReadWindow = {},
  ): Promise<PullRequestActivity[]> {
    const months = await mapWithConcurrency(monthChunks(range), MAX_CONCURRENT_MONTHS, async (month) => {
      const readable = overlapOf(month, window);
      const pullRequests = readable ? await this.cachedMonth(repository, readable) : [];
      onMonthFetched?.(month);
      return pullRequests;
    });
    return months.flat().filter(mergedWithin(range));
  }

  repositoryExists(repository: RepositoryRef): Promise<boolean> {
    return this.source.repositoryExists(repository);
  }

  countMergedPullRequests(repository: RepositoryRef, span: InstantRange): Promise<number> {
    return this.source.countMergedPullRequests(repository, span);
  }

  pullRequest(repository: RepositoryRef, number: number): Promise<FetchedPullRequest | null> {
    return this.source.pullRequest(repository, number);
  }

  takeDamagedEntries(): DamagedEntries[] {
    return this.damaged.take();
  }

  async clear(): Promise<void> {
    this.generation += 1;
    this.inFlight.clear();
    await this.cache.clear();
  }

  private async cachedMonth(repository: RepositoryRef, month: DateRange): Promise<PullRequestActivity[]> {
    const key = cacheKey(repository, month);
    const cached = await this.cache.get(key);
    if (cached && this.isFresh(cached, month)) return cached.pullRequests;
    const pending = this.inFlight.get(key) ?? this.fetchAndStore(key, repository, month);
    this.inFlight.set(key, pending);
    return pending;
  }

  private isFresh(cached: CachedMonth, month: DateRange): boolean {
    const fetchedAfterTheMonthEnded = isoDate(new Date(cached.fetchedAt)) > month.until;
    return fetchedAfterTheMonthEnded || this.now().getTime() - cached.fetchedAt < IN_PROGRESS_TTL_MINUTES * MINUTE_MS;
  }

  private async localOrFetchedMonth(repository: RepositoryRef, month: DateRange): Promise<PullRequestActivity[]> {
    if (!monthHasEnded(month, isoDate(this.now()))) return this.source.mergedPullRequests(repository, month);
    const saved = await this.localMonths.read(repository, month);
    if (saved.state === 'saved') return saved.pullRequests;
    const fetched = await this.source.mergedPullRequests(repository, month);
    if (saved.state === 'damaged') {
      await this.localMonths.replaceDamaged(repository, month, fetched);
      this.damaged.record(repository, month);
    } else await this.localMonths.saveFetched(repository, month, fetched);
    return fetched;
  }

  private async fetchAndStore(
    key: string,
    repository: RepositoryRef,
    month: DateRange,
  ): Promise<PullRequestActivity[]> {
    const generation = this.generation;
    try {
      const fetched = await this.localOrFetchedMonth(repository, month);
      if (generation === this.generation)
        await this.cache.set(key, { fetchedAt: this.now().getTime(), pullRequests: fetched });
      return fetched;
    } finally {
      if (generation === this.generation) this.inFlight.delete(key);
    }
  }
}
