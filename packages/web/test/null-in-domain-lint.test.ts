import { expect, test } from 'vitest';
import { lintingWith } from '#test/linting.ts';

const rejections = lintingWith('no-restricted-syntax');

const nullType = 'export type Total = number | null;\n';
const nullLiteral = 'export const total = null;\n';

test.each(['insight', 'workspace', 'people', 'pull-requests', 'git-history'])(
  'theNullTypeFailsLintInTheDomainOf %s',
  async (module) => {
    const found = await rejections(nullType, `packages/${module}/src/domain/sample.ts`);

    expect(found).toEqual(['no-restricted-syntax']);
  },
);

test('theNullLiteralFailsLintInADomain', async () => {
  const found = await rejections(nullLiteral, 'packages/pull-requests/src/domain/metrics/sample.ts');

  expect(found).toEqual(['no-restricted-syntax']);
});

test('nullFailsLintInTheEntryOfTheDomain', async () => {
  const found = await rejections(nullLiteral, 'packages/pull-requests/src/domain/index.ts');

  expect(found).toEqual(['no-restricted-syntax']);
});

test.each([
  'packages/pull-requests/src/adapters/sample.ts',
  'packages/pull-requests/src/cli/sample.ts',
  'packages/server/src/sample.ts',
])('lintAllowsNullOutsideADomain %s', async (filePath) => {
  const found = await rejections(nullType + nullLiteral, filePath);

  expect(found).toEqual([]);
});

test('commandLineSyntaxStillFailsLintInADomain', async () => {
  const found = await rejections("export const hint = 'pass --since';\n", 'packages/insight/src/domain/sample.ts');

  expect(found).toEqual(['no-restricted-syntax']);
});
