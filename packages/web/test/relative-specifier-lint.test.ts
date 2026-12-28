import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const eslint = new ESLint({
  cwd: ROOT,
  ruleFilter: ({ ruleId }) => ruleId === 'fluxion/no-relative-import' || ruleId === 'no-restricted-imports',
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

async function rejections(source: string, filePath = 'packages/web/test/sample.ts'): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath });
  return result?.messages.map((message) => message.ruleId ?? message.message) ?? [];
}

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

test.each(['packages/cli/src/sample.ts', 'packages/server/src/sample.ts'])(
  'aRelativeImportOfAFactoryFailsBothBansIn %s',
  async (filePath) => {
    const found = await rejections(
      "import { createSprintGroup } from '../domain/index.ts';\nexport const x = createSprintGroup;\n",
      filePath,
    );

    expect(found.sort()).toEqual(['fluxion/no-relative-import', 'no-restricted-imports']);
  },
);
