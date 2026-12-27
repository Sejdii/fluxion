import type { Command } from '@commander-js/extra-typings';
import { DataError, UsageError } from '@fluxion/insight';
import type { ExportOutcome, HistoryExportUseCases } from '@fluxion/pull-requests';
import { formatExportOutcome, formatExportSummary } from './format-export.js';
import type { CliIo } from './cli-io.js';
import { repositoryPaths } from './repository-paths.js';

function checkAllExported(outcomes: ExportOutcome[]): void {
  const failed = outcomes.filter((outcome) => outcome.status === 'failed').length;
  if (failed > 0)
    throw new DataError(`${failed} former ${failed === 1 ? 'repository' : 'repositories'} could not be exported`);
}

export function addMigration(program: Command, history: HistoryExportUseCases, io: CliIo): void {
  program
    .command('migration')
    .description('Work with migrated repositories')
    .command('export')
    .description('Save the history of former repositories to disk and record the files in migration.yaml')
    .requiredOption(
      '--repos <paths...>',
      'repositories whose former repositories to export, as comma-separated relative paths',
    )
    .option('--migration <path>', 'file declaring migrated repositories (default: migration.yaml in this folder)')
    .option('--force', 'export again what is already recorded')
    .action(async (options) => {
      const repos = repositoryPaths(options.repos);
      if (repos.length === 0) throw new UsageError('Give at least one repository with --repos');
      const request = {
        repos,
        force: options.force ?? false,
        ...(options.migration === undefined ? {} : { migration: options.migration }),
      };
      const outcomes = await history.exportFormer(request, (outcome) => io.stdout(formatExportOutcome(outcome)));
      io.stdout(formatExportSummary(outcomes));
      checkAllExported(outcomes);
    });
}
