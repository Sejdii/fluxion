import { UsageError } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import type { Migration, ReadDates } from '#src/domain/repositories/migration.ts';

export type MigrationBreach =
  | { rule: 'fromAfterUntil'; former: number; from: string; until: string }
  | { rule: 'oldestHasFrom' }
  | { rule: 'missingFrom'; until: string }
  | { rule: 'overlap'; until: string; nextFrom: string }
  | { rule: 'duplicate'; name: string };

export class InvalidMigrationError extends UsageError {
  constructor(
    readonly migration: number,
    readonly breach: MigrationBreach,
  ) {
    super(`Migration ${migration + 1} breaks the rule ${breach.rule}`);
  }
}

function breachWithinALocation(former: ReadDates[]): MigrationBreach | undefined {
  for (const [index, { from, until }] of former.entries()) {
    if (from !== undefined && from > until) return { rule: 'fromAfterUntil', former: index, from, until };
  }
  return undefined;
}

function breachOfChain(former: ReadDates[], currentFrom: string): MigrationBreach | undefined {
  const oldestFirst = [...former].sort((one, other) => one.until.localeCompare(other.until));
  if (oldestFirst[0]?.from !== undefined) return { rule: 'oldestHasFrom' };
  for (const [position, { until }] of oldestFirst.entries()) {
    const next = oldestFirst[position + 1];
    const nextFrom = next ? next.from : currentFrom;
    if (nextFrom === undefined) return { rule: 'missingFrom', until: next!.until };
    if (until >= nextFrom) return { rule: 'overlap', until, nextFrom };
  }
  return undefined;
}

function targetName(migration: Migration): string {
  const name = 'host' in migration ? migration.host : locationName(migration.repository);
  return name.toLowerCase();
}

function checkDeclaredOnce(migrations: Migration[]): void {
  const names = migrations.map(targetName);
  const repeated = names.findIndex((name, index) => names.indexOf(name) !== index);
  if (repeated !== -1) throw new InvalidMigrationError(repeated, { rule: 'duplicate', name: names[repeated]! });
}

export function checkMigrations(migrations: Migration[]): void {
  migrations.forEach((migration, index) => {
    const former = migration.former ?? [];
    const breach = breachWithinALocation(former) ?? breachOfChain(former, migration.from);
    if (breach) throw new InvalidMigrationError(index, breach);
  });
  checkDeclaredOnce(migrations);
}
