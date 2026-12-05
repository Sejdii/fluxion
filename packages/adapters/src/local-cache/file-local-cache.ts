import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import {
  locationName,
  type DateRange,
  usageByRepository,
  type LocalCache,
  type MonthUsage,
  type PullRequestActivity,
  type RepositoryRef,
  type RepositoryUsage,
} from '@fluxion/core';
import { isObject, isPullRequest, recordOf } from '../activity-records.js';
import { writeAtomically } from '../write-atomically.js';

const FORMAT_VERSION = 1;
const CACHE_FOLDER = 'cache';
const HOME_FOLDER = '.fluxion';
const ENTRY_EXTENSION = '.json';

export function fluxionHome(env: Record<string, string | undefined>, homeDirectory: string): string {
  return env['FLUXION_HOME'] || join(homeDirectory, HOME_FOLDER);
}

function folderOf(home: string, { host, owner, name }: RepositoryRef): string {
  return join(home, CACHE_FOLDER, host.toLowerCase(), owner.toLowerCase(), name.toLowerCase());
}

function fileOf(home: string, location: RepositoryRef, { since, until }: DateRange): string {
  return join(folderOf(home, location), `${since}..${until}${ENTRY_EXTENSION}`);
}

function entryText(
  location: RepositoryRef,
  days: DateRange,
  pullRequests: PullRequestActivity[],
  former: boolean,
): string {
  const entry = {
    version: FORMAT_VERSION,
    repository: locationName(location),
    days,
    ...(former ? { former } : {}),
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

const DAMAGED_FILE_FACTS = { outdated: false, former: false };

function factsOf(text: string): { outdated: boolean; former: boolean } {
  try {
    const entry: unknown = JSON.parse(text);
    if (!isObject(entry)) return DAMAGED_FILE_FACTS;
    return { outdated: entry['version'] !== FORMAT_VERSION, former: entry['former'] === true };
  } catch {
    return DAMAGED_FILE_FACTS;
  }
}

async function monthFileOf(root: string, path: string): Promise<MonthUsage | undefined> {
  const [host, owner, name, file, ...deeper] = path.split(sep);
  if (!host || !owner || !name || !file?.endsWith(ENTRY_EXTENSION) || deeper.length > 0) return undefined;
  try {
    const [{ size }, text] = await Promise.all([stat(join(root, path)), readFile(join(root, path), 'utf8')]);
    return { repository: { host, owner, name }, bytes: size, ...factsOf(text) };
  } catch {
    const goneSinceTheFolderWasListed = undefined;
    return goneSinceTheFolderWasListed;
  }
}

async function usageIn(root: string): Promise<RepositoryUsage[]> {
  const paths = await readdir(root, { recursive: true }).catch(() => []);
  const months = await Promise.all(paths.map((path) => monthFileOf(root, path)));
  return usageByRepository(months.filter((month) => month !== undefined));
}

export function fileLocalCache(home: string): LocalCache {
  return {
    read: async (location, days) => {
      const text = await readFile(fileOf(home, location, days), 'utf8').catch(() => undefined);
      return text === undefined ? undefined : pullRequestsOf(text);
    },
    write: (location, days, pullRequests, { former = false } = {}) =>
      writeAtomically(fileOf(home, location, days), entryText(location, days, pullRequests, former)),
    usage: () => usageIn(join(home, CACHE_FOLDER)),
    deleteRepository: (location) => rm(folderOf(home, location), { recursive: true, force: true }),
    deleteAll: () => rm(join(home, CACHE_FOLDER), { recursive: true, force: true }),
  };
}
