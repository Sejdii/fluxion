import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  locationName,
  type DateRange,
  type LocalCache,
  type PullRequestActivity,
  type RepositoryRef,
} from '@fluxion/core';
import { isObject, isPullRequest, recordOf } from '../activity-records.js';
import { writeAtomically } from '../write-atomically.js';

const FORMAT_VERSION = 1;
const CACHE_FOLDER = 'cache';
const HOME_FOLDER = '.fluxion';

export function fluxionHome(env: Record<string, string | undefined>, homeDirectory: string): string {
  return env['FLUXION_HOME'] || join(homeDirectory, HOME_FOLDER);
}

function fileOf(home: string, { host, owner, name }: RepositoryRef, { since, until }: DateRange): string {
  return join(
    home,
    CACHE_FOLDER,
    host.toLowerCase(),
    owner.toLowerCase(),
    name.toLowerCase(),
    `${since}..${until}.json`,
  );
}

function entryText(location: RepositoryRef, days: DateRange, pullRequests: PullRequestActivity[]): string {
  const entry = {
    version: FORMAT_VERSION,
    repository: locationName(location),
    days,
    pullRequests: pullRequests.map(recordOf),
  };
  return `${JSON.stringify(entry)}\n`;
}

function pullRequestsOf(text: string): PullRequestActivity[] | undefined {
  try {
    const entry: unknown = JSON.parse(text);
    if (!isObject(entry) || entry['version'] !== FORMAT_VERSION) return undefined;
    const { pullRequests } = entry;
    return Array.isArray(pullRequests) && pullRequests.every(isPullRequest)
      ? (pullRequests as PullRequestActivity[])
      : undefined;
  } catch {
    return undefined;
  }
}

export function fileLocalCache(home: string): LocalCache {
  return {
    read: async (location, days) => {
      const text = await readFile(fileOf(home, location, days), 'utf8').catch(() => undefined);
      return text === undefined ? undefined : pullRequestsOf(text);
    },
    write: (location, days, pullRequests) =>
      writeAtomically(fileOf(home, location, days), entryText(location, days, pullRequests)),
  };
}
