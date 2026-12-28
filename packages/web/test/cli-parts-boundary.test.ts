import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

function otherImportedBy(path: string, target: string, specifier: string): Record<string, string> {
  return {
    [target]: 'export const other = 1;',
    [path]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

const CLI_PART = 'packages/pull-requests/src/cli/index.ts';

test('theServerImportingTheCliPartOfAProductFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/server/src/index.ts', CLI_PART, '../../pull-requests/src/cli/index.ts'),
  );

  expect(found.sort()).toEqual(['only-cli-imports-cli-parts', 'server-imports-only-domain']);
});

test('aCliPartImportingItsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(CLI_PART, 'packages/pull-requests/src/adapters/index.ts', '../adapters/index.ts'),
  );

  expect(found).toEqual(['cli-parts-never-import-adapters']);
});

test('aCliPartImportingDomainInternalsFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(CLI_PART, 'packages/pull-requests/src/domain/metric-query.ts', '../domain/metric-query.ts'),
  );

  expect(found).toEqual(['cli-parts-reach-the-domain-through-its-entry']);
});

test('aProductCliPartImportingTheSharedCliPartIsAllowed', async () => {
  const found = await violations(
    otherImportedBy(CLI_PART, 'packages/insight/src/cli/index.ts', '../../../insight/src/cli/index.ts'),
  );

  expect(found).toEqual([]);
});
