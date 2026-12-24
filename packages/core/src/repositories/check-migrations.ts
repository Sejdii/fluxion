import { UsageError } from '../errors.js';
import { locationName } from './location.js';
import type { Migration } from './migration.js';

export type MigrationBreach =
  | { rule: 'fromAfterUntil'; former: number; from: string; until: string }
  | { rule: 'oldestHasFrom'; former: number; from: string }
  | { rule: 'missingFrom'; former: number; until: string }
  | { rule: 'overlap'; former: number; until: string; nextFrom: string }
  | { rule: 'duplicate'; name: string };

export class InvalidMigrationError extends UsageError {
  constructor(
    readonly migration: number,
    readonly breach: MigrationBreach,
  ) {
    super(`Migration ${migration + 1} breaks the rule ${breach.rule}`);
  }
}

interface Dates {
  from?: string;
  until: string;
}

function breachWithinALocation(former: Dates[]): MigrationBreach | undefined {
  for (const [index, { from, until }] of former.entries()) {
    if (from !== undefined && from > until) return { rule: 'fromAfterUntil', former: index, from, until };
  }
  return undefined;
}

function breachOfChain(former: Dates[], currentFrom: string): MigrationBreach | undefined {
  const oldestFirst = former
    .map((dates, index) => ({ ...dates, index }))
    .sort((one, other) => one.until.localeCompare(other.until));
  const oldest = oldestFirst[0];
  if (oldest?.from !== undefined) return { rule: 'oldestHasFrom', former: oldest.index, from: oldest.from };
  for (const [position, { index, until }] of oldestFirst.entries()) {
    const next = oldestFirst[position + 1];
    const nextFrom = next ? next.from : currentFrom;
    if (nextFrom === undefined) return { rule: 'missingFrom', former: next!.index, until: next!.until };
    if (until >= nextFrom) return { rule: 'overlap', former: index, until, nextFrom };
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
