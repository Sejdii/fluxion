import type { Command } from '@commander-js/extra-typings';
import type { DateRange, SaveOutcome } from '@fluxion/core';
import type { CliIo } from './cli-io.js';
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

const MONTH_LENGTH = 7;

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

export function addCache(program: Command, run: RunSaveToLocalCache, io: CliIo): void {
  program
    .command('cache')
    .description('Work with the local cache of ended months in ~/.fluxion (or FLUXION_HOME)')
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
