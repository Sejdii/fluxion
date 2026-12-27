import type { Migration } from '@fluxion/pull-requests';
import type { MigrationSources } from '@fluxion/pull-requests';
import type { StartingChoices } from './starting-values.js';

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
