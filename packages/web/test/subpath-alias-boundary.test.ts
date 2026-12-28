import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const ALIASES = JSON.stringify({ type: 'module', imports: { '#src/*': './src/*', '#test/*': './test/*' } });

function aliasImportedBy(pack: string, source: string, target: string, specifier: string): Record<string, string> {
  return {
    [`packages/${pack}/package.json`]: ALIASES,
    [`packages/${pack}/${target}`]: 'export const other = 1;',
    [`packages/${pack}/${source}`]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

test('aCliAdapterTestImportingTheCompositionThroughAnAliasFailsTheDependencyRules', async () => {
  const found = await violations(
    aliasImportedBy('cli', 'test/cache.test.ts', 'src/composition.ts', '#src/composition.ts'),
  );

  expect(found).toEqual(['cli-adapter-tests-never-compose']);
});

test('serverSourceImportingItsTestsThroughAnAliasFailsTheDependencyRules', async () => {
  const found = await violations(
    aliasImportedBy('server', 'src/index.ts', 'test/fake-dependencies.ts', '#test/fake-dependencies.ts'),
  );

  expect(found).toEqual(['src-never-imports-tests']);
});
