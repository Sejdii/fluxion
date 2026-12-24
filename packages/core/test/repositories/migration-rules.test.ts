import { expect, test } from 'vitest';
import {
  checkMigrations,
  InvalidMigrationError,
  UsageError,
  type FormerHost,
  type Migration,
} from '../../src/index.js';

function chain(...former: FormerHost[]): Migration {
  return { host: 'new.ghe.com', from: '2026-05-01', former };
}

function breachOf(...migrations: Migration[]): unknown {
  try {
    checkMigrations(migrations);
  } catch (error) {
    if (error instanceof InvalidMigrationError) return { migration: error.migration, ...error.breach };
    throw error;
  }
  return null;
}

test('aChainOfSeparateDateRangesIsValid', () => {
  const migration = chain(
    { host: 'middle.example.com', from: '2026-03-01', until: '2026-04-30' },
    { host: 'old.example.com', until: '2026-02-28' },
  );

  expect(breachOf(migration, { host: 'other.ghe.com', from: '2026-01-01' })).toBeNull();
});

test('aLocationReadForOneDayIsValid', () => {
  const migration = chain(
    { host: 'middle.example.com', from: '2026-03-01', until: '2026-03-01' },
    { host: 'old.example.com', until: '2026-02-28' },
  );

  expect(breachOf(migration)).toBeNull();
});

test('aBrokenRuleIsAUsageError', () => {
  const migration = chain({ host: 'old.example.com', until: '2026-05-01' });

  expect(() => checkMigrations([migration])).toThrow(UsageError);
});

test('aFormerLocationCannotStartAfterItsLastDay', () => {
  const migration = chain(
    { host: 'old.example.com', until: '2026-02-28' },
    { host: 'middle.example.com', from: '2026-04-01', until: '2026-03-01' },
  );

  expect(breachOf(migration)).toEqual({
    migration: 0,
    rule: 'fromAfterUntil',
    former: 1,
    from: '2026-04-01',
    until: '2026-03-01',
  });
});

test('aFormerLocationCannotReachTheFirstDayOfTheCurrentRepository', () => {
  const migration = chain({ host: 'old.example.com', until: '2026-05-01' });

  expect(breachOf(migration)).toEqual({
    migration: 0,
    rule: 'overlap',
    former: 0,
    until: '2026-05-01',
    nextFrom: '2026-05-01',
  });
});

test('theDatesOfTwoFormerLocationsCannotOverlap', () => {
  const migration = chain(
    { host: 'middle.example.com', from: '2026-02-01', until: '2026-03-01' },
    { host: 'old.example.com', until: '2026-02-15' },
  );

  expect(breachOf(migration)).toEqual({
    migration: 0,
    rule: 'overlap',
    former: 1,
    until: '2026-02-15',
    nextFrom: '2026-02-01',
  });
});

test('aMiddleLocationNeedsItsOwnFirstDay', () => {
  const migration = chain(
    { host: 'middle.example.com', until: '2026-03-01' },
    { host: 'old.example.com', until: '2026-02-15' },
  );

  expect(breachOf(migration)).toEqual({ migration: 0, rule: 'missingFrom', former: 0, until: '2026-03-01' });
});

test('theOldestLocationCannotHaveAFirstDay', () => {
  const migration = chain({ host: 'old.example.com', from: '2026-01-01', until: '2026-03-01' });

  expect(breachOf(migration)).toEqual({ migration: 0, rule: 'oldestHasFrom', former: 0, from: '2026-01-01' });
});

test('aHostHasOnlyOneMigration', () => {
  const migrations: Migration[] = [
    { host: 'new.ghe.com', from: '2026-01-01' },
    { host: 'NEW.ghe.com', from: '2026-02-01' },
  ];

  expect(breachOf(...migrations)).toEqual({ migration: 1, rule: 'duplicate', name: 'new.ghe.com' });
});

test('aRepositoryHasOnlyOneMigration', () => {
  const repository = { host: 'new.ghe.com', owner: 'team', name: 'web' };

  expect(
    breachOf({ repository, from: '2026-01-01' }, { repository: { ...repository, name: 'Web' }, from: '2026-02-01' }),
  ).toEqual({ migration: 1, rule: 'duplicate', name: 'new.ghe.com/team/web' });
});
