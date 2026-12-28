import type { Migration } from '#src/domain/repositories/migration.ts';
import type { MigrationSources } from '#src/domain/repository-selection.ts';
import { checkHolidayCountry, type PublicHolidays, type WorkSchedule } from '@fluxion/insight';

export interface StartingChoices {
  repos?: string[];
  workSchedule?: WorkSchedule;
  migration?: string;
}

export interface StartingValues extends StartingChoices {
  migrations: Migration[];
}

type StartingPorts = Pick<MigrationSources, 'readMigrations'> & { publicHolidays: PublicHolidays };

export const NO_STARTING_VALUES: StartingValues = { migrations: [] };

export async function readStartingValues(
  { readMigrations, publicHolidays }: StartingPorts,
  choices: StartingChoices,
): Promise<StartingValues> {
  checkHolidayCountry(choices.workSchedule, publicHolidays);
  return { ...choices, migrations: await readMigrations(choices.migration) };
}
