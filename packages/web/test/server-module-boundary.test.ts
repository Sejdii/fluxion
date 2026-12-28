import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

function otherImportedByTheServer(target: string, specifier: string): Record<string, string> {
  return {
    [target]: 'export const other = 1;',
    'packages/server/src/index.ts': `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

test('theServerImportingAProductsDomainIsAllowed', async () => {
  const found = await violations(
    otherImportedByTheServer('packages/pull-requests/src/domain/index.ts', '../../pull-requests/src/domain/index.ts'),
  );

  expect(found).toEqual([]);
});

test('theServerImportingAProductsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedByTheServer(
      'packages/pull-requests/src/adapters/index.ts',
      '../../pull-requests/src/adapters/index.ts',
    ),
  );

  expect(found.sort()).toEqual(['only-cli-imports-adapters', 'server-imports-only-domain']);
});
