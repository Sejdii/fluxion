import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import {
  DAMAGED_ENTRY,
  locationName,
  MISSING_ENTRY,
  OUTDATED_ENTRY,
  type LocalEntry,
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
const MONTH_LENGTH = 7;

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

function isOlderVersion(version: unknown): boolean {
  return typeof version === 'number' && version < FORMAT_VERSION;
}

function entryOf(text: string): LocalEntry {
  try {
    const entry: unknown = JSON.parse(text);
    if (!isObject(entry)) return DAMAGED_ENTRY;
    if (isOlderVersion(entry['version'])) return OUTDATED_ENTRY;
    if (entry['version'] !== FORMAT_VERSION) return DAMAGED_ENTRY;
    const { pullRequests } = entry;
    return Array.isArray(pullRequests) && pullRequests.every(isPullRequest)
      ? { state: 'saved', pullRequests: pullRequests as PullRequestActivity[] }
      : DAMAGED_ENTRY;
  } catch {
    return DAMAGED_ENTRY;
  }
}

function isMissingFile(error: unknown): boolean {
  return isObject(error) && error['code'] === 'ENOENT';
}

async function entryIn(file: string): Promise<LocalEntry> {
  try {
    return entryOf(await readFile(file, 'utf8'));
  } catch (error) {
    return isMissingFile(error) ? MISSING_ENTRY : DAMAGED_ENTRY;
  }
}

const DAMAGED_FILE_FACTS = { outdated: false, former: false };

function factsOf(text: string): { outdated: boolean; former: boolean } {
  try {
    const entry: unknown = JSON.parse(text);
    if (!isObject(entry)) return DAMAGED_FILE_FACTS;
    return { outdated: isOlderVersion(entry['version']), former: entry['former'] === true };
  } catch {
    return DAMAGED_FILE_FACTS;
  }
}

async function monthFileOf(root: string, path: string): Promise<MonthUsage | undefined> {
  const [host, owner, name, file, ...deeper] = path.split(sep);
  if (!host || !owner || !name || !file?.endsWith(ENTRY_EXTENSION) || deeper.length > 0) return undefined;
  try {
    const [{ size }, text] = await Promise.all([stat(join(root, path)), readFile(join(root, path), 'utf8')]);
    const month = file.slice(0, MONTH_LENGTH);
    return { repository: { host, owner, name }, month, bytes: size, ...factsOf(text) };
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
    read: (location, days) => entryIn(fileOf(home, location, days)),
    write: (location, days, pullRequests, { former = false } = {}) =>
      writeAtomically(fileOf(home, location, days), entryText(location, days, pullRequests, former)),
    usage: () => usageIn(join(home, CACHE_FOLDER)),
    deleteRepository: (location) => rm(folderOf(home, location), { recursive: true, force: true }),
    deleteAll: () => rm(join(home, CACHE_FOLDER), { recursive: true, force: true }),
  };
}
