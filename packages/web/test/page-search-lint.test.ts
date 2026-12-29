import { expect, test } from 'vitest';
import { lintingWith } from '#test/linting.ts';

const rejections = lintingWith('no-restricted-syntax');

test.each([
  ['querySelector', "document.querySelector('.app');\n"],
  ['querySelectorAll', "document.querySelectorAll('.app');\n"],
  ['closest', "export const near = (from: Element) => from.closest('.app');\n"],
  ['an optional call', "export const near = (from?: Element) => from?.closest?.('.app');\n"],
])('searchingThePageInWebCodeFailsLintWith %s', async (_, source) => {
  const found = await rejections(source, 'packages/web/src/sample.ts');

  expect(found).toEqual(['no-restricted-syntax']);
});

test.each(['git-history', 'insight', 'pull-requests'])(
  'searchingThePageInTheWebPartOfAModuleFailsLintIn %s',
  async (module) => {
    const found = await rejections("document.querySelector('.app');\n", `packages/${module}/src/web/sample.tsx`);

    expect(found).toEqual(['no-restricted-syntax']);
  },
);

test.each([
  ['a web test', 'packages/web/test/sample.ts'],
  ['an e2e test', 'e2e/sample.ts'],
])('lintAllowsSearchingThePageIn %s', async (_, filePath) => {
  const found = await rejections("document.querySelector('.app');\n", filePath);

  expect(found).toEqual([]);
});
