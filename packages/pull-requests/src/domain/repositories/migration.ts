import type { Panel } from '@fluxion/insight';
import { dayAfter, dayBefore, DataError, type DateRange } from '@fluxion/insight';
import type { ReadWindow } from '#src/domain/calendar/date-range.ts';
import {
  displayName,
  type PullRequestActivity,
  type PullRequestSource,
  type RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import type { ExportReader } from '#src/domain/repositories/export-store.ts';
import { exportedPullRequests, StaleExportError } from '#src/domain/repositories/exported-history.ts';
import { locationName, sameText } from '#src/domain/repositories/location.ts';

export interface ReadDates {
  from?: string;
  until: string;
}

export interface FormerHost extends ReadDates {
  host: string;
  files?: Record<string, string>;
  notFound?: string[];
}

export interface FormerRepository extends ReadDates {
  repository: RepositoryRef;
  file?: string;
}

export type Migration =
  | { host: string; from: string; former?: FormerHost[] }
  | { repository: RepositoryRef; from: string; former?: FormerRepository[] };

export interface MigrationPanel extends Panel {
  kind: 'migration';
  migration: MigrationFacts;
}

export interface MigrationFacts {
  repositories: string[];
  treatedAsNew: string[];
  notFound: string[];
}

export interface LocationRead {
  location: RepositoryRef;
  window: ReadWindow;
  former: boolean;
  exported?: PullRequestActivity[];
}

export interface RepositoryHistory {
  current: RepositoryRef;
  reads: LocationRead[];
  gaps: DateRange[];
}

export interface ResolvedHistories {
  histories: RepositoryHistory[];
  facts?: MigrationFacts;
}

const BEGINNING_OF_TIME = '0000-01-01';
const DATE_LENGTH = 10;

export interface FormerLocation {
  location: RepositoryRef;
  from: string | undefined;
  until: string;
  file: string | undefined;
  knownMissing: boolean;
}

interface FoundLocation extends FormerLocation {
  exported?: PullRequestActivity[];
}

interface Resolved {
  history: RepositoryHistory;
  hasEntry: boolean;
  isNew: boolean;
  notFound: string[];
}

function sameLocation(one: RepositoryRef, other: RepositoryRef): boolean {
  return sameText(locationName(one), locationName(other));
}

export function entryFor(repository: RepositoryRef, migrations: Migration[]): Migration | undefined {
  const ownEntry = migrations.find(
    (migration) => 'repository' in migration && sameLocation(migration.repository, repository),
  );
  return ownEntry ?? migrations.find((migration) => 'host' in migration && sameText(migration.host, repository.host));
}

function ofRepositoryEntry(former: FormerRepository[]): FormerLocation[] {
  return former.map(({ repository: location, from, until, file }) => ({
    location,
    from,
    until,
    file,
    knownMissing: false,
  }));
}

function ofHostEntry(repository: RepositoryRef, former: FormerHost[]): FormerLocation[] {
  const name = displayName(repository);
  return former.map(({ host, from, until, files = {}, notFound = [] }) => {
    const file = Object.entries(files).find(([key]) => sameText(key, name))?.[1];
    return {
      location: { ...repository, host },
      from,
      until,
      file,
      knownMissing: notFound.some((one) => sameText(one, name)),
    };
  });
}

export function formerLocationsOf(repository: RepositoryRef, entry: Migration): FormerLocation[] {
  const locations =
    'repository' in entry ? ofRepositoryEntry(entry.former ?? []) : ofHostEntry(repository, entry.former ?? []);
  const oldestFirst = locations.sort((one, other) => one.until.localeCompare(other.until));
  return oldestFirst.map((one, index) => {
    const older = oldestFirst[index - 1];
    return older ? { ...one, from: one.from ?? dayAfter(older.until) } : one;
  });
}

function currentOf(location: RepositoryRef, migration: Migration): RepositoryRef {
  return 'repository' in migration ? migration.repository : { ...location, host: migration.host };
}

export function latestDeclaredUntil(location: RepositoryRef, migrations: Migration[]): string {
  const untils = migrations.flatMap((migration) => {
    const current = currentOf(location, migration);
    if (entryFor(current, migrations) !== migration) return [];
    return formerLocationsOf(current, migration)
      .filter((former) => sameLocation(former.location, location))
      .map((former) => former.until);
  });
  return untils.sort().reverse().join(' ').slice(0, DATE_LENGTH);
}

export function isFormerLocation(repository: RepositoryRef, migrations: Migration[]): boolean {
  return migrations.some((migration) =>
    formerLocationsOf(repository, migration).some(({ location }) => sameLocation(location, repository)),
  );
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

function readsOf(current: RepositoryRef, entry: Migration, found: FoundLocation[]): LocationRead[] {
  const former = found.map(({ location, from, until, exported }) => ({
    location,
    window: { ...(from ? { since: from } : {}), until },
    former: true,
    ...(exported ? { exported } : {}),
  }));
  return [...former, { location: current, window: { since: entry.from }, former: false }];
}

function namingLocation<T>(
  current: RepositoryRef,
  former: RepositoryRef | undefined,
  task: () => Promise<T>,
): Promise<T> {
  const formerName = former ? `: former repository ${locationName(former)}` : '';
  const subject = `${displayName(current)}${formerName}: `;
  return task().catch((error: unknown) => {
    if (error instanceof StaleExportError) throw error.prefixedWith(subject);
    if (error instanceof DataError) throw new DataError(subject + error.message, { cause: error });
    throw error;
  });
}

export function namingFailures<T>(history: RepositoryHistory, read: LocationRead, task: () => Promise<T>): Promise<T> {
  return namingLocation(history.current, read.former ? read.location : undefined, task);
}

interface HistorySources {
  source: PullRequestSource;
  exports: ExportReader;
}

async function foundAt(
  { source, exports }: HistorySources,
  former: FormerLocation,
): Promise<FoundLocation | undefined> {
  const { location, file, until, knownMissing } = former;
  if (file !== undefined) return { ...former, exported: await exportedPullRequests(exports, file, location, until) };
  if (knownMissing) return undefined;
  return (await source.repositoryExists(location)) ? former : undefined;
}

async function resolveOne(sources: HistorySources, current: RepositoryRef, entry: Migration): Promise<Resolved> {
  const former = formerLocationsOf(current, entry);
  const lookups = await Promise.all(
    former.map((one) => namingLocation(current, one.location, () => foundAt(sources, one))),
  );
  const found = lookups.filter((one) => one !== undefined);
  const missing = former
    .filter((_, index) => lookups[index] === undefined)
    .map(({ location }) => locationName(location));
  if ('repository' in entry && missing.length > 0) {
    throw new DataError(`${displayName(current)}: former repository ${missing.join(', ')} was not found`);
  }
  if (former.length > 0 && found.length === 0)
    return { history: unmigrated(current), hasEntry: true, isNew: true, notFound: [] };
  const history = { current, reads: readsOf(current, entry, found), gaps: gapsOf(former, entry.from) };
  return { history, hasEntry: true, isNew: false, notFound: missing };
}

function factsOf(resolved: Resolved[]): MigrationFacts | undefined {
  const hasEntry = resolved.filter((one) => one.hasEntry);
  if (hasEntry.length === 0) return undefined;
  return {
    repositories: hasEntry.filter((one) => !one.isNew).map((one) => displayName(one.history.current)),
    treatedAsNew: hasEntry.filter((one) => one.isNew).map((one) => displayName(one.history.current)),
    notFound: hasEntry.flatMap((one) => one.notFound),
  };
}

export async function resolveHistories(
  sources: HistorySources,
  repositories: RepositoryRef[],
  migrations: Migration[] = [],
): Promise<ResolvedHistories> {
  const resolved = await Promise.all(
    repositories.map(async (repository) => {
      const entry = entryFor(repository, migrations);
      return entry
        ? resolveOne(sources, repository, entry)
        : { history: unmigrated(repository), hasEntry: false, isNew: false, notFound: [] };
    }),
  );
  return { histories: resolved.map((one) => one.history), facts: factsOf(resolved) };
}
