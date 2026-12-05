import { Argument, type Command } from '@commander-js/extra-typings';
import {
  UsageError,
  locationName,
  parseLocationName,
  type ClearedLocalCache,
  type DateRange,
  type LocalCacheStatus,
  type RepositoryRef,
  type RepositoryUsage,
  type SaveOutcome,
} from '@fluxion/core';
import type { CliIo } from './cli-io.js';
import { columns } from './format-lines.js';
import { repositoryPaths } from './repository-paths.js';

export interface SaveToLocalCacheRequest {
  since?: string;
  until?: string;
  repos?: string[];
  migration?: string;
  force: boolean;
}

export type RunSaveToLocalCache = (
  request: SaveToLocalCacheRequest,
  report: (outcome: SaveOutcome) => void,
) => Promise<SaveOutcome[]>;

export type RunLocalCacheStatus = () => Promise<LocalCacheStatus>;

export type RunClearLocalCache = (repository: RepositoryRef | undefined) => Promise<ClearedLocalCache>;

export type RunTurnAutoSave = (on: boolean) => Promise<void>;

export interface CacheRunners {
  saveToLocalCache: RunSaveToLocalCache;
  localCacheStatus: RunLocalCacheStatus;
  clearLocalCache: RunClearLocalCache;
  turnAutoSave: RunTurnAutoSave;
}

const MONTH_LENGTH = 7;
const BYTES_PER_KB = 1024;
const LARGER_UNITS = ['KB', 'MB', 'GB'];

function isWholeMonth({ since, until }: DateRange): boolean {
  const dayAfter = new Date(`${until}T00:00:00Z`);
  dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
  return (
    since.endsWith('-01') &&
    since.slice(0, MONTH_LENGTH) === until.slice(0, MONTH_LENGTH) &&
    dayAfter.getUTCDate() === 1
  );
}

function daysLabel(days: DateRange): string {
  return isWholeMonth(days) ? days.since.slice(0, MONTH_LENGTH) : `${days.since}..${days.until}`;
}

export function formatSaveOutcome(outcome: SaveOutcome): string {
  const where = `${outcome.repository} ${daysLabel(outcome.days)}`;
  return outcome.status === 'saved'
    ? `${where}: saved ${outcome.pullRequests} merged pull requests\n`
    : `${where}: skipped, already cached (--force saves it again)\n`;
}

function formatSaveSummary(outcomes: SaveOutcome[]): string {
  const count = (status: SaveOutcome['status']) => outcomes.filter((outcome) => outcome.status === status).length;
  return `Saved ${count('saved')}, skipped ${count('skipped')}\n`;
}

function formatSize(bytes: number): string {
  let size = bytes;
  let unit = 'B';
  for (const larger of LARGER_UNITS) {
    if (size < BYTES_PER_KB) break;
    size /= BYTES_PER_KB;
    unit = larger;
  }
  return unit === 'B' ? `${bytes} B` : `${size.toFixed(1)} ${unit}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function repositoryCells(usage: RepositoryUsage): string[] {
  return [
    locationName(usage.repository),
    plural(usage.months, 'month', 'months'),
    formatSize(usage.bytes),
    usage.outdatedMonths > 0 ? `${usage.outdatedMonths} saved by an older version` : '',
    usage.former ? 'former repository' : '',
  ];
}

export function formatLocalCacheStatus(status: LocalCacheStatus): string {
  if (status.repositories.length === 0) return 'The local cache is empty. fluxion cache save fills it.\n';
  const total = `${plural(status.months, 'month', 'months')} in ${plural(status.repositories.length, 'repository', 'repositories')}`;
  return `Local cache: ${formatSize(status.bytes)}, ${total}\n${columns(status.repositories.map(repositoryCells))}`;
}

function repositoryOption(name: string): RepositoryRef {
  const repository = parseLocationName(name);
  if (!repository)
    throw new UsageError(`Invalid repository "${name}". Use host/owner/name, such as github.com/acme/api`);
  return repository;
}

function formatCleared(cleared: ClearedLocalCache, repository: RepositoryRef | undefined): string {
  const months = plural(cleared.months, 'month', 'months');
  if (repository !== undefined)
    return `Deleted ${months} of ${locationName(repository)} (${formatSize(cleared.bytes)}) from the local cache.\n`;
  const repositories = plural(cleared.repositories, 'repository', 'repositories');
  return `Deleted ${months} in ${repositories} (${formatSize(cleared.bytes)}) from the local cache. Migration exports are kept.\n`;
}

function formatAutoSave(on: boolean): string {
  return on
    ? 'Auto-save is on: ended months that Fluxion fetches are written to the local cache.\n'
    : 'Auto-save is off: nothing is written to the local cache unless you save a range.\n';
}

function addAuto(cache: Command, run: RunTurnAutoSave, io: CliIo): void {
  cache
    .command('auto')
    .description(
      'Turn auto-save on or off: with it on, the ended months that queries and the dashboard fetch are written to the local cache (default: off)',
    )
    .addArgument(new Argument('<state>', 'on or off').choices(['on', 'off'] as const))
    .action(async (state) => {
      const on = state === 'on';
      await run(on);
      io.stdout(formatAutoSave(on));
    });
}

function addSave(cache: Command, run: RunSaveToLocalCache, io: CliIo): void {
  cache
    .command('save')
    .description('Save every ended month of a range to the local cache; the month in progress is never saved')
    .option('--since <date>', 'first merge date, YYYY-MM-DD (default: 90 days before --until)')
    .option('--until <date>', 'last merge date, YYYY-MM-DD (default: today)')
    .option(
      '--repos <paths...>',
      'repositories to save, as comma-separated relative paths (default: this repository, or all found below)',
    )
    .option(
      '--migration <path>',
      'file declaring migrated repositories (default: migration.yaml in this folder, if present)',
    )
    .option('--force', 'save again the months that are already cached')
    .action(async (options) => {
      const repos = repositoryPaths(options.repos);
      const request = {
        force: options.force ?? false,
        ...(options.since === undefined ? {} : { since: options.since }),
        ...(options.until === undefined ? {} : { until: options.until }),
        ...(options.migration === undefined ? {} : { migration: options.migration }),
        ...(repos.length === 0 ? {} : { repos }),
      };
      const outcomes = await run(request, (outcome) => io.stdout(formatSaveOutcome(outcome)));
      io.stdout(formatSaveSummary(outcomes));
    });
}

export function addCache(program: Command, runners: CacheRunners, io: CliIo): void {
  const cache = program
    .command('cache')
    .description('Work with the local cache of ended months in ~/.fluxion (or FLUXION_HOME)');
  addSave(cache, runners.saveToLocalCache, io);
  cache
    .command('status')
    .description('Print the size of the local cache, in total and per repository')
    .action(async () => io.stdout(formatLocalCacheStatus(await runners.localCacheStatus())));
  cache
    .command('clear')
    .description('Delete the local cache without a prompt; migration exports are never touched')
    .option('--repo <host/owner/name>', 'delete only this repository, such as github.com/acme/api')
    .action(async (options) => {
      const repository = options.repo === undefined ? undefined : repositoryOption(options.repo);
      io.stdout(formatCleared(await runners.clearLocalCache(repository), repository));
    });
  addAuto(cache, runners.turnAutoSave, io);
}
