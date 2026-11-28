import { dayAfter, dayBefore } from './dates.js';
import { DataError } from './errors.js';
import { displayName, type DateRange, type PullRequestSource, type ReadWindow, type RepositoryRef } from './pull-request-source.js';

export interface FormerHost {
  host: string;
  from?: string;
  until: string;
}

export interface FormerRepository {
  repository: RepositoryRef;
  from?: string;
  until: string;
}

export type Migration =
  | { host: string; from: string; former?: FormerHost[] }
  | { repository: RepositoryRef; from: string; former?: FormerRepository[] };

export interface MigrationFacts {
  repositories: string[];
  treatedAsNew: string[];
  notFound: string[];
}

export interface LocationRead {
  location: RepositoryRef;
  window: ReadWindow;
  former: boolean;
}

export interface RepositoryHistory {
  current: RepositoryRef;
  reads: LocationRead[];
  gaps: DateRange[];
}

export interface ResolvedHistories {
  histories: RepositoryHistory[];
  facts: MigrationFacts | null;
}

const BEGINNING_OF_TIME = '0000-01-01';

interface FormerLocation {
  location: RepositoryRef;
  from: string | undefined;
  until: string;
}

interface Resolved {
  history: RepositoryHistory;
  covered: boolean;
  isNew: boolean;
  notFound: string[];
}

export function locationName({ host, owner, name }: RepositoryRef): string {
  return `${host}/${owner}/${name}`;
}

function sameText(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}

function sameLocation(one: RepositoryRef, other: RepositoryRef): boolean {
  return sameText(locationName(one), locationName(other));
}

function entryFor(repository: RepositoryRef, migrations: Migration[]): Migration | undefined {
  const ownEntry = migrations.find((migration) => 'repository' in migration && sameLocation(migration.repository, repository));
  return ownEntry ?? migrations.find((migration) => 'host' in migration && sameText(migration.host, repository.host));
}

function formerLocationsOf(repository: RepositoryRef, entry: Migration): FormerLocation[] {
  const locations: FormerLocation[] =
    'repository' in entry
      ? (entry.former ?? []).map(({ repository: location, from, until }) => ({ location, from, until }))
      : (entry.former ?? []).map(({ host, from, until }) => ({ location: { ...repository, host }, from, until }));
  const oldestFirst = locations.sort((one, other) => one.until.localeCompare(other.until));
  return oldestFirst.map((one, index) => {
    const older = oldestFirst[index - 1];
    return older ? { ...one, from: one.from ?? dayAfter(older.until) } : one;
  });
}

export function isFormerLocation(repository: RepositoryRef, migrations: Migration[]): boolean {
  return migrations.some((migration) => formerLocationsOf(repository, migration).some(({ location }) => sameLocation(location, repository)));
}

function gapsOf(former: FormerLocation[], currentFrom: string): DateRange[] {
  if (former.length === 0) return [{ since: BEGINNING_OF_TIME, until: dayBefore(currentFrom) }];
  return former.flatMap(({ until }, index) => {
    const next = former[index + 1];
    const gap = { since: dayAfter(until), until: dayBefore(next?.from ?? currentFrom) };
    return gap.since <= gap.until ? [gap] : [];
  });
}

function unmigrated(current: RepositoryRef): RepositoryHistory {
  return { current, reads: [{ location: current, window: {}, former: false }], gaps: [] };
}

function readsOf(current: RepositoryRef, entry: Migration, found: FormerLocation[]): LocationRead[] {
  const former = found.map(({ location, from, until }) => ({ location, window: { ...(from ? { since: from } : {}), until }, former: true }));
  return [...former, { location: current, window: { since: entry.from }, former: false }];
}

export function namingFailures<T>(history: RepositoryHistory, read: LocationRead, task: () => Promise<T>): Promise<T> {
  const former = read.former ? `: former repository ${locationName(read.location)}` : '';
  return task().catch((error: unknown) => {
    if (error instanceof DataError) throw new DataError(`${displayName(history.current)}${former}: ${error.message}`, { cause: error });
    throw error;
  });
}

async function existingOf(source: PullRequestSource, current: RepositoryRef, former: FormerLocation[]): Promise<FormerLocation[]> {
  const history = unmigrated(current);
  const exists = await Promise.all(
    former.map(({ location }) => namingFailures(history, { location, window: {}, former: true }, () => source.repositoryExists(location))),
  );
  return former.filter((_, index) => exists[index]);
}

async function resolveOne(source: PullRequestSource, current: RepositoryRef, entry: Migration): Promise<Resolved> {
  const former = formerLocationsOf(current, entry);
  const found = await existingOf(source, current, former);
  const missing = former.filter((location) => !found.includes(location)).map(({ location }) => locationName(location));
  if ('repository' in entry && missing.length > 0) {
    throw new DataError(`${displayName(current)}: former repository ${missing.join(', ')} was not found`);
  }
  if (former.length > 0 && found.length === 0) return { history: unmigrated(current), covered: true, isNew: true, notFound: [] };
  const history = { current, reads: readsOf(current, entry, found), gaps: gapsOf(former, entry.from) };
  return { history, covered: true, isNew: false, notFound: missing };
}

function factsOf(resolved: Resolved[]): MigrationFacts | null {
  const covered = resolved.filter((one) => one.covered);
  if (covered.length === 0) return null;
  return {
    repositories: covered.filter((one) => !one.isNew).map((one) => displayName(one.history.current)),
    treatedAsNew: covered.filter((one) => one.isNew).map((one) => displayName(one.history.current)),
    notFound: covered.flatMap((one) => one.notFound),
  };
}

export async function resolveHistories(source: PullRequestSource, repositories: RepositoryRef[], migrations: Migration[] = []): Promise<ResolvedHistories> {
  const resolved = await Promise.all(
    repositories.map(async (repository) => {
      const entry = entryFor(repository, migrations);
      return entry ? resolveOne(source, repository, entry) : { history: unmigrated(repository), covered: false, isNew: false, notFound: [] };
    }),
  );
  return { histories: resolved.map((one) => one.history), facts: factsOf(resolved) };
}
