import { expect, test } from 'vitest';
import { damagedEntriesWarning } from '../../../src/domain/index.ts';

test('oneDamagedMonthIsNamedInTheSingular', () => {
  expect(damagedEntriesWarning({ repository: 'github.com/acme/api', months: ['2026-04'] })).toBe(
    '1 cached month of github.com/acme/api (2026-04) could not be read and was fetched again from GitHub. ' +
      'The file was replaced.',
  );
});
