import type { DateRange } from '../calendar/date-range.js';
import { locationName } from '../repositories/location.js';
import type { PullRequestActivity, RepositoryRef } from '../source/pull-request-source.js';

export interface LocalCacheReader {
  read(location: RepositoryRef, days: DateRange): Promise<PullRequestActivity[] | undefined>;
}

export interface WriteOptions {
  former?: boolean;
}

export interface RepositoryUsage {
  repository: RepositoryRef;
  months: number;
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
  read: () => Promise.resolve(undefined),
};

export interface MonthUsage {
  repository: RepositoryRef;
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
  pullRequests: PullRequestActivity[] | undefined;
}

const OUTDATED_ENTRY_BYTES = 1;

function keyOf(location: RepositoryRef, days: DateRange): string {
  return `${repositoryKeyOf(location)}|${days.since}..${days.until}`;
}

export class InMemoryLocalCache implements LocalCache {
  private readonly entries = new Map<string, Entry>();

  read(location: RepositoryRef, days: DateRange): Promise<PullRequestActivity[] | undefined> {
    return Promise.resolve(this.entries.get(keyOf(location, days))?.pullRequests);
  }

  write(
    location: RepositoryRef,
    days: DateRange,
    pullRequests: PullRequestActivity[],
    { former = false }: WriteOptions = {},
  ): Promise<void> {
    const bytes = JSON.stringify(pullRequests).length;
    this.entries.set(keyOf(location, days), { repository: location, pullRequests, bytes, outdated: false, former });
    return Promise.resolve();
  }

  writeOutdated(location: RepositoryRef, days: DateRange): void {
    this.entries.set(keyOf(location, days), {
      repository: location,
      pullRequests: undefined,
      bytes: OUTDATED_ENTRY_BYTES,
      outdated: true,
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
