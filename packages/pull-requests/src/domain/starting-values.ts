import type { Migration } from './repositories/migration.js';
import type { MigrationSources } from './repository-selection.js';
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
