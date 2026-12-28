import type { Migration } from '#src/domain/repositories/migration.ts';
import type { MigrationSources } from '#src/domain/repository-selection.ts';
import type { WorkSchedule } from '@fluxion/insight';

export interface StartingChoices {
  repos?: string[];
  workSchedule?: WorkSchedule;
  migration?: string;
}

export interface StartingValues extends StartingChoices {
  migrations: Migration[];
}

export const NO_STARTING_VALUES: StartingValues = { migrations: [] };

export async function readStartingValues(
  { readMigrations }: Pick<MigrationSources, 'readMigrations'>,
  choices: StartingChoices,
): Promise<StartingValues> {
  return { ...choices, migrations: await readMigrations(choices.migration) };
}
