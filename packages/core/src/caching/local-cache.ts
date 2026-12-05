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

interface Entry {
  location: RepositoryRef;
  pullRequests: PullRequestActivity[] | undefined;
  bytes: number;
  former: boolean;
}

const OUTDATED_ENTRY_BYTES = 1;

function repositoryKeyOf(location: RepositoryRef): string {
  return locationName(location).toLowerCase();
}

function keyOf(location: RepositoryRef, days: DateRange): string {
  return `${repositoryKeyOf(location)}|${days.since}..${days.until}`;
}

function usageOf(entries: Entry[]): RepositoryUsage {
  return {
    repository: entries[0]!.location,
    months: entries.length,
    bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
    outdatedMonths: entries.filter((entry) => entry.pullRequests === undefined).length,
    former: entries.some((entry) => entry.former),
  };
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
    this.entries.set(keyOf(location, days), { location, pullRequests, bytes, former });
    return Promise.resolve();
  }

  writeOutdated(location: RepositoryRef, days: DateRange): void {
    this.entries.set(keyOf(location, days), {
      location,
      pullRequests: undefined,
      bytes: OUTDATED_ENTRY_BYTES,
      former: false,
    });
  }

  usage(): Promise<RepositoryUsage[]> {
    const byRepository = new Map<string, Entry[]>();
    for (const entry of this.entries.values()) {
      const key = repositoryKeyOf(entry.location);
      byRepository.set(key, [...(byRepository.get(key) ?? []), entry]);
    }
    return Promise.resolve([...byRepository.values()].map(usageOf));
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
