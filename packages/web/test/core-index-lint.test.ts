import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const RULE = 'no-restricted-syntax';
const eslint = new ESLint({
  cwd: ROOT,
  ruleFilter: ({ ruleId }) => ruleId === RULE,
  overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
});

async function rejections(source: string): Promise<number> {
  const [result] = await eslint.lintText(source, { filePath: 'packages/core/src/index.ts' });
  return result?.messages.filter((message) => message.ruleId === RULE).length ?? 0;
}

test('aValueExportedFromAFeatureThroughTheIndexFailsLint', async () => {
  const found = await rejections("export { queryPullRequestCount } from './features/count/count-query.js';\n");

  expect(found).toBe(1);
});

test('everythingExportedFromAFeatureThroughTheIndexFailsLint', async () => {
  const found = await rejections("export * from './features/sprint/sprint-use-cases.js';\n");

  expect(found).toBe(1);
});

test('aValueImportedFromAFeatureIntoTheIndexFailsLint', async () => {
  const found = await rejections(
    "import { queryPullRequestCount } from './features/count/count-query.js';\nexport { queryPullRequestCount };\n",
  );

  expect(found).toBe(1);
});

test('aTypeExportedFromAFeatureThroughTheIndexIsAllowed', async () => {
  const found = await rejections(
    [
      "export type { ExportOutcome } from './features/export-history/export-history.js';",
      "export { type Explanation } from './features/explain/explain-pull-request.js';",
      '',
    ].join('\n'),
  );

  expect(found).toBe(0);
});

test('aValueExportedFromOutsideTheFeaturesThroughTheIndexIsAllowed', async () => {
  const found = await rejections("export { createSprintUseCases } from './use-cases/sprint-use-cases.js';\n");

  expect(found).toBe(0);
});

test('aValueExportedFromTheMetricGroupRegistryThroughTheIndexFailsLint', async () => {
  const found = await rejections("export { groupOf } from './metric-groups.js';\n");

  expect(found).toBe(1);
});
