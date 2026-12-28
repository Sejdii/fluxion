import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

function importedBy(source: string, target: string, specifier: string): Record<string, string> {
  return {
    [target]: 'export const other = 1;',
    [source]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

const SERVER_TEST = 'packages/server/test/dashboard.test.ts';
const CLI_TEST = 'packages/cli/test/cache.test.ts';

test('aTestImportingAnotherPackagesTestingEntryIsAllowed', async () => {
  const found = await violations(
    importedBy(SERVER_TEST, 'packages/pull-requests/test/testing.ts', '../../pull-requests/test/testing.ts'),
  );

  expect(found).toEqual([]);
});

test('aTestImportingAnotherPackagesTestInternalsFailsTheDependencyRules', async () => {
  const found = await violations(
    importedBy(CLI_TEST, 'packages/pull-requests/test/domain/fakes.ts', '../../pull-requests/test/domain/fakes.ts'),
  );

  expect(found).toEqual(['tests-only-via-testing-entry']);
});

test('sourceImportingATestingEntryFailsTheDependencyRules', async () => {
  const found = await violations(
    importedBy(
      'packages/cli/src/index.ts',
      'packages/pull-requests/test/testing.ts',
      '../../pull-requests/test/testing.ts',
    ),
  );

  expect(found).toEqual(['src-never-imports-tests']);
});
