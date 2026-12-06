import type { DateRange } from '../calendar/date-range.js';
import { locationName } from '../repositories/location.js';
import type { PullRequestActivity, RepositoryRef } from '../source/pull-request-source.js';

export type LocalEntry =
  | { state: 'saved'; pullRequests: PullRequestActivity[] }
  | { state: 'missing' }
  | { state: 'damaged' }
  | { state: 'outdated' };

export const MISSING_ENTRY: LocalEntry = { state: 'missing' };
export const DAMAGED_ENTRY: LocalEntry = { state: 'damaged' };
export const OUTDATED_ENTRY: LocalEntry = { state: 'outdated' };

export interface LocalCacheReader {
  read(location: RepositoryRef, days: DateRange): Promise<LocalEntry>;
}

export interface WriteOptions {
  former?: boolean;
}

export interface CachedMonth {
  month: string;
  bytes: number;
  outdated: boolean;
}

export interface RepositoryUsage {
  repository: RepositoryRef;
  months: number;
  cachedMonths: CachedMonth[];
  bytes: number;
  outdatedMonths: number;
  former: boolean;
}

export interface LocalCache extends LocalCacheReader {
  write(
    location: RepositoryRef,
    days: DateRange,
    pullRequests: PullRequestActivity[],
    options?: WriteOptions,
  ): Promise<void>;
  usage(): Promise<RepositoryUsage[]>;
  deleteRepository(location: RepositoryRef): Promise<void>;
  deleteAll(): Promise<void>;
}

export const NO_LOCAL_CACHE: LocalCacheReader = {
  read: () => Promise.resolve(MISSING_ENTRY),
};

export interface MonthUsage {
  repository: RepositoryRef;
  month: string;
  bytes: number;
  outdated: boolean;
  former: boolean;
}

function repositoryKeyOf(location: RepositoryRef): string {
  return locationName(location).toLowerCase();
}

function usageOf(months: MonthUsage[]): RepositoryUsage {
  return {
    repository: months[0]!.repository,
    months: months.length,
    cachedMonths: months
      .map(({ month, bytes, outdated }) => ({ month, bytes, outdated }))
      .sort((one, other) => one.month.localeCompare(other.month)),
    bytes: months.reduce((sum, month) => sum + month.bytes, 0),
    outdatedMonths: months.filter((month) => month.outdated).length,
    former: months.some((month) => month.former),
  };
}

export function usageByRepository(months: Iterable<MonthUsage>): RepositoryUsage[] {
  const byRepository = new Map<string, MonthUsage[]>();
  for (const month of months) {
    const key = repositoryKeyOf(month.repository);
    byRepository.set(key, [...(byRepository.get(key) ?? []), month]);
  }
  return [...byRepository.values()].map(usageOf);
}

interface Entry extends MonthUsage {
  entry: LocalEntry;
}

const UNREADABLE_ENTRY_BYTES = 1;
const MONTH_LENGTH = 7;

function monthKeyOf({ since }: DateRange): string {
  return since.slice(0, MONTH_LENGTH);
}

function keyOf(location: RepositoryRef, days: DateRange): string {
  return `${repositoryKeyOf(location)}|${days.since}..${days.until}`;
}

export class InMemoryLocalCache implements LocalCache {
  private readonly entries = new Map<string, Entry>();

  read(location: RepositoryRef, days: DateRange): Promise<LocalEntry> {
    return Promise.resolve(this.entries.get(keyOf(location, days))?.entry ?? MISSING_ENTRY);
  }

  write(
    location: RepositoryRef,
    days: DateRange,
    pullRequests: PullRequestActivity[],
    { former = false }: WriteOptions = {},
  ): Promise<void> {
    const bytes = JSON.stringify(pullRequests).length;
    const entry: LocalEntry = { state: 'saved', pullRequests };
    this.entries.set(keyOf(location, days), {
      repository: location,
      month: monthKeyOf(days),
      entry,
      bytes,
      outdated: false,
      former,
    });
    return Promise.resolve();
  }

  savedPullRequests(location: RepositoryRef, days: DateRange): PullRequestActivity[] | undefined {
    const entry = this.entries.get(keyOf(location, days))?.entry;
    return entry?.state === 'saved' ? entry.pullRequests : undefined;
  }

  writeOutdated(location: RepositoryRef, days: DateRange): void {
    this.writeUnreadable(location, days, OUTDATED_ENTRY);
  }

  writeDamaged(location: RepositoryRef, days: DateRange): void {
    this.writeUnreadable(location, days, DAMAGED_ENTRY);
  }

  private writeUnreadable(location: RepositoryRef, days: DateRange, entry: LocalEntry): void {
    this.entries.set(keyOf(location, days), {
      repository: location,
      month: monthKeyOf(days),
      entry,
      bytes: UNREADABLE_ENTRY_BYTES,
      outdated: entry.state === 'outdated',
      former: false,
    });
  }

  usage(): Promise<RepositoryUsage[]> {
    return Promise.resolve(usageByRepository(this.entries.values()));
  }

  deleteRepository(location: RepositoryRef): Promise<void> {
    const prefix = `${repositoryKeyOf(location)}|`;
    [...this.entries.keys()].filter((key) => key.startsWith(prefix)).forEach((key) => this.entries.delete(key));
    return Promise.resolve();
  }

  deleteAll(): Promise<void> {
    this.entries.clear();
    return Promise.resolve();
  }
}
