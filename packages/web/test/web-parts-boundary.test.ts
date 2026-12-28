import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

function importing(path: string, target: string, specifier: string): Record<string, string> {
  return {
    [target]: 'export const other = 1;',
    [path]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

const WEB_PART = 'packages/pull-requests/src/web/index.tsx';

test('theWebShellImportingTheWebPartOfAProductIsAllowed', async () => {
  const found = await violations(
    importing('packages/web/src/main.tsx', WEB_PART, '../../pull-requests/src/web/index.tsx'),
  );

  expect(found).toEqual([]);
});

test('theServerImportingTheWebPartOfAProductFailsTheDependencyRules', async () => {
  const found = await violations(
    importing('packages/server/src/index.ts', WEB_PART, '../../pull-requests/src/web/index.tsx'),
  );

  expect(found.sort()).toEqual(['only-web-imports-web-parts', 'server-imports-only-domain']);
});

test('aProductWebPartImportingTheWebShellFailsTheDependencyRules', async () => {
  const found = await violations(importing(WEB_PART, 'packages/web/src/format.ts', '../../../web/src/format.ts'));

  expect(found.sort()).toEqual([
    'product-web-imports-only-domain-insight-and-chart',
    'pull-requests-imports-only-shared-modules',
  ]);
});

test('aProductWebPartImportingBehaviourOfItsDomainFailsTheDependencyRules', async () => {
  const found = await violations(
    importing(WEB_PART, 'packages/pull-requests/src/domain/index.ts', '../domain/index.ts'),
  );

  expect(found).toEqual(['product-web-imports-only-types-from-domain']);
});

test('aProductWebPartImportingTheChartIsAllowed', async () => {
  const found = await violations(importing(WEB_PART, 'packages/chart/src/index.ts', '../../../chart/src/index.ts'));

  expect(found).toEqual([]);
});

test('aProductDomainImportingTheChartFailsTheDependencyRules', async () => {
  const found = await violations(
    importing(
      'packages/pull-requests/src/domain/index.ts',
      'packages/chart/src/index.ts',
      '../../../chart/src/index.ts',
    ),
  );

  expect(found.sort()).toEqual([
    'only-web-parts-of-products-import-chart',
    'pull-requests-domain-imports-nothing-outward',
  ]);
});
