import { isoDate } from '../../calendar/dates.js';
import { DataError, UsageError } from '../../errors.js';
import type { ExportSlot, ExportStore } from '../../repositories/export-store.js';
import { locationName } from '../../repositories/location.js';
import { entryFor, formerLocationsOf, type FormerLocation, type Migration } from '../../repositories/migration.js';
import { displayName, type PullRequestSource, type RepositoryFinder, type RepositoryRef } from '../../source/pull-request-source.js';
import { wholeHistory } from './fetch-history.js';

export interface ExportPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  migrations: Migration[];
  exports: ExportStore;
}

export interface ExportRequest {
  force?: boolean;
}

export type ExportOutcome =
  | { status: 'noFormerRepository'; repository: string }
  | { status: 'skipped' | 'notFound'; repository: string; former: string }
  | { status: 'saved'; repository: string; former: string; file: string; pullRequests: number; until: string }
  | { status: 'failed'; repository: string; former: string; reason: string };

interface Target extends FormerLocation {
  current: RepositoryRef;
  scope: ExportSlot['scope'];
}

interface SavedExport {
  file: string;
  pullRequests: number;
  until: string;
}

interface Run {
  ports: ExportPorts;
  force: boolean;
  today: string;
  targets: Target[];
  saved: Map<string, SavedExport>;
}

function targetsOf(current: RepositoryRef, migrations: Migration[]): Target[] {
  const entry = entryFor(current, migrations);
  if (!entry) return [];
  const scope = 'host' in entry ? 'host' : 'repository';
  return formerLocationsOf(current, entry).map((former) => ({ ...former, current, scope }));
}

function keyOf(location: RepositoryRef): string {
  return locationName(location).toLowerCase();
}

function latestUntilOf(run: Run, location: RepositoryRef): string {
  const untils = run.targets.filter((target) => keyOf(target.location) === keyOf(location)).map((target) => target.until);
  return untils.reduce((latest, until) => (until > latest ? until : latest));
}

async function saveOnce(run: Run, location: RepositoryRef): Promise<SavedExport> {
  const known = run.saved.get(keyOf(location));
  if (known) return known;
  const until = latestUntilOf(run, location);
  if (until >= run.today) throw new DataError(`cannot be exported before ${until}, its last day, has passed`);
  const pullRequests = await wholeHistory(run.ports.pullRequests, location, until);
  const file = await run.ports.exports.save({ repository: location, until, pullRequests });
  const saved = { file, pullRequests: pullRequests.length, until };
  run.saved.set(keyOf(location), saved);
  return saved;
}

async function exportOne(run: Run, target: Target): Promise<ExportOutcome> {
  const { current, location, scope, until, file, knownMissing } = target;
  const names = { repository: displayName(current), former: locationName(location) };
  if (!run.force && (file !== undefined || knownMissing)) return { status: 'skipped', ...names };
  const slot = { current, former: location, until, scope };
  if (!(await run.ports.pullRequests.repositoryExists(location))) {
    if (scope === 'repository' || file !== undefined) throw new DataError('was not found');
    await run.ports.exports.recordNotFound(slot);
    return { status: 'notFound', ...names };
  }
  const saved = await saveOnce(run, location);
  await run.ports.exports.recordFile(slot, saved.file);
  return { status: 'saved', ...names, ...saved };
}

async function attempt(run: Run, target: Target): Promise<ExportOutcome> {
  try {
    return await exportOne(run, target);
  } catch (error) {
    if (!(error instanceof DataError)) throw error;
    return { status: 'failed', repository: displayName(target.current), former: locationName(target.location), reason: error.message };
  }
}

export async function exportFormerHistory(ports: ExportPorts, request: ExportRequest, now: Date, onOutcome: (outcome: ExportOutcome) => void = () => undefined): Promise<ExportOutcome[]> {
  if (ports.migrations.length === 0) throw new UsageError('No migration is declared, so there is nothing to export. Declare former repositories in migration.yaml');
  const repositories = await ports.repositories.find();
  const targets = repositories.flatMap((repository) => targetsOf(repository, ports.migrations));
  const run: Run = { ports, force: request.force ?? false, today: isoDate(now), targets, saved: new Map() };
  const outcomes: ExportOutcome[] = [];
  const report = (outcome: ExportOutcome): void => {
    outcomes.push(outcome);
    onOutcome(outcome);
  };
  for (const repository of repositories) {
    const own = targets.filter((target) => target.current === repository);
    if (own.length === 0) report({ status: 'noFormerRepository', repository: displayName(repository) });
    for (const target of own) report(await attempt(run, target));
  }
  return outcomes;
}
