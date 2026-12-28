import { parseWorkSchedule, UsageError } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { readStartingValues, type Migration } from '#src/domain/index.ts';
import { portsOver } from '#test/domain/repository-ports.ts';

const migrationsIn = (file: string, migration: Migration) => (path?: string) =>
  Promise.resolve(path === file ? [migration] : []);

test('theStartingChoicesAreKeptWithTheMigrationsOfTheStartingFile', async () => {
  const web = { host: 'github.com', owner: 'acme', name: 'web' };
  const migration: Migration = { repository: web, from: '2026-03-10', former: [] };
  const readMigrations = migrationsIn('moves.yaml', migration);

  const start = await readStartingValues(portsOver({ readMigrations }), { repos: ['web'], migration: 'moves.yaml' });

  expect(start).toEqual({ repos: ['web'], migration: 'moves.yaml', migrations: [migration] });
});

test('anUnknownStartingHolidayCountryIsRefused', async () => {
  const workSchedule = parseWorkSchedule({ holidayCountry: 'XX', timeZone: 'UTC' });
  const ports = portsOver({ readMigrations: () => Promise.resolve([]) });

  await expect(readStartingValues(ports, { workSchedule })).rejects.toThrow(UsageError);
});
