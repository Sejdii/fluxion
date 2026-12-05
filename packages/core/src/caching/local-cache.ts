import type { DateRange } from '../calendar/date-range.js';
import { locationName } from '../repositories/location.js';
import type { PullRequestActivity, RepositoryRef } from '../source/pull-request-source.js';

export interface LocalCacheReader {
  read(location: RepositoryRef, days: DateRange): Promise<PullRequestActivity[] | undefined>;
}

export interface LocalCache extends LocalCacheReader {
  write(location: RepositoryRef, days: DateRange, pullRequests: PullRequestActivity[]): Promise<void>;
}

export const NO_LOCAL_CACHE: LocalCacheReader = {
  read: () => Promise.resolve(undefined),
};

function keyOf(location: RepositoryRef, days: DateRange): string {
  return `${locationName(location).toLowerCase()}|${days.since}..${days.until}`;
}

export class InMemoryLocalCache implements LocalCache {
  private readonly entries = new Map<string, PullRequestActivity[]>();

  read(location: RepositoryRef, days: DateRange): Promise<PullRequestActivity[] | undefined> {
    return Promise.resolve(this.entries.get(keyOf(location, days)));
  }

  write(location: RepositoryRef, days: DateRange, pullRequests: PullRequestActivity[]): Promise<void> {
    this.entries.set(keyOf(location, days), pullRequests);
    return Promise.resolve();
  }
}
