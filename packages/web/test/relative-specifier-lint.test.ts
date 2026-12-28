import { expect, test } from 'vitest';
import { lintingWith } from '#test/linting.ts';

const rejections = lintingWith('fluxion/no-relative-import');
const factoryBanRejections = lintingWith('no-restricted-imports');

test.each([
  ['an import', "import { violations } from './dependency-violations.ts';\nexport const x = violations;\n"],
  ['a type import', "import type { Violation } from './dependency-violations.ts';\nexport type X = Violation;\n"],
  ['a side effect import', "import './dependency-violations.ts';\n"],
  ['a re-export', "export { violations } from './dependency-violations.ts';\n"],
  ['a star re-export', "export * from '../src/api.ts';\n"],
  ['a folder import', "export * from '..';\n"],
  ['a dynamic import', "export const x = import('./dependency-violations.ts');\n"],
  ['a dynamic import of a template', 'export const x = (name: string) => import(`./${name}.ts`);\n'],
  ['an import type', "export type X = import('./dependency-violations.ts').Violation;\n"],
  ['a module mock', "vi.mock('./dependency-violations.ts');\n"],
  ['a concatenated dynamic import', "export const x = (name: string) => import('./' + name + '.ts');\n"],
  ['an asserted dynamic import', "export const x = import('./dependency-violations.ts' as string);\n"],
  ['a module mock through vitest', "vitest.mock('./dependency-violations.ts');\n"],
  ['a resolved specifier', "export const x = import.meta.resolve('./dependency-violations.ts');\n"],
  ['a require import', "import x = require('./dependency-violations.ts');\nexport const y = x;\n"],
  ['a module declaration', "declare module './dependency-violations.ts' {}\n"],
])('aRelativeSpecifierFailsLintIn %s', async (_, source) => {
  const found = await rejections(source);

  expect(found).toEqual(['fluxion/no-relative-import']);
});

test.each([
  'packages/web/src/sample.tsx',
  'packages/cli/src/sample.ts',
  'packages/server/test/sample.ts',
  'scripts/sample.ts',
  'e2e/sample.ts',
  'vitest.config.ts',
  'scripts/sample.mts',
  'scripts/sample.cts',
])('aRelativeSpecifierFailsLintInTheFile %s', async (filePath) => {
  const found = await rejections("export * from './sample-neighbour.ts';\n", filePath);

  expect(found).toEqual(['fluxion/no-relative-import']);
});

test.each([
  ['a subpath alias', "export * from '#test/dependency-violations.ts';\n"],
  ['a package name', "export * from '@fluxion/core';\n"],
  ['a path that is not a specifier', "export const x = new URL('./sample.json', import.meta.url);\n"],
  ['a glob pattern', "export const x = import.meta.glob('./*.ts');\n"],
])('lintAllows %s', async (_, source) => {
  const found = await rejections(source);

  expect(found).toEqual([]);
});

const relativeFactory =
  "import { createSprintGroup } from '../domain/index.ts';\nexport const x = createSprintGroup;\n";
const guarded = ['packages/cli/src/sample.ts', 'packages/server/src/sample.ts'];

test.each(guarded)('aRelativeImportOfAFactoryFailsTheRelativeBanIn %s', async (filePath) => {
  const found = await rejections(relativeFactory, filePath);

  expect(found).toEqual(['fluxion/no-relative-import']);
});

test.each(guarded)('aRelativeImportOfAFactoryFailsTheFactoryBanIn %s', async (filePath) => {
  const found = await factoryBanRejections(relativeFactory, filePath);

  expect(found).toEqual(['no-restricted-imports']);
});
