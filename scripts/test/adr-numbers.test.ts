import { expect, test } from 'vitest';
import { checkAdrNumbers } from '#scripts/adr-numbers.ts';

test('shouldFindNoProblemsWhenEveryAdrHasItsOwnNumber', () => {
  const problems = checkAdrNumbers(['0001-core-runs-server-side.md', '0002-ports-return-activity-records.md']);

  expect(problems).toEqual([]);
});

test('shouldNameEveryFileThatSharesANumber', () => {
  const problems = checkAdrNumbers(['0025-the-domain-has-no-null.md', '0001-core.md', '0025-public-holidays.md']);

  expect(problems).toEqual(['ADR number 0025 is repeated: 0025-public-holidays.md, 0025-the-domain-has-no-null.md']);
});
