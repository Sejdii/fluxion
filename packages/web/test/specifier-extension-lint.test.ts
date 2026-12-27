import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const eslint = new ESLint({
  cwd: ROOT,
  ruleFilter: ({ ruleId }) => ruleId === 'fluxion/no-js-for-typescript' || ruleId === 'no-restricted-imports',
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

async function rejections(source: string, filePath = 'packages/web/test/sample.ts'): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath });
  return result?.messages.map((message) => message.ruleId ?? message.message) ?? [];
}

test.each([
  ['an import', "import { violations } from './dependency-violations.js';\nexport const x = violations;\n"],
  ['a re-export', "export { violations } from './dependency-violations.js';\n"],
  ['a star re-export', "export * from './dependency-violations.js';\n"],
  ['a dynamic import', "export const x = import('./dependency-violations.js');\n"],
  ['an import type', "export type X = import('./dependency-violations.js').X;\n"],
  ['a module mock', "vi.mock('./dependency-violations.js');\n"],
  ['a module unmock', "vi.doUnmock('./dependency-violations.js');\n"],
  ['a require import', "import x = require('./dependency-violations.js');\nexport const y = x;\n"],
  ['a module declaration', "declare module './dependency-violations.js' {}\n"],
  ['an import of a .tsx file', "export * from '../../chart/src/Chart.js';\n"],
])('aJavaScriptSpecifierForATypeScriptFileFailsLintIn %s', async (_, source) => {
  const found = await rejections(source);

  expect(found).toEqual(['fluxion/no-js-for-typescript']);
});

test.each([
  ['the real extension', "export * from './dependency-violations.ts';\n"],
  ['a real JavaScript file', "export * from '../../../eslint-rules/no-comments.js';\n"],
  ['a dependency', "export * from '@eslint/js';\n"],
])('lintAllowsASpecifierNaming %s', async (_, source) => {
  const found = await rejections(source);

  expect(found).toEqual([]);
});

test('theFactoryBanStillAppliesToADomainEntryImportedByItsFile', async () => {
  const found = await rejections(
    "import { createSprintGroup } from '../domain/index.ts';\nexport const x = createSprintGroup;\n",
    'packages/pull-requests/src/cli/index.ts',
  );

  expect(found).toEqual(['no-restricted-imports']);
});
