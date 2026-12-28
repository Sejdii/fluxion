import { expect, test } from 'vitest';
import { lintingWith } from '#test/linting.ts';

const lint = lintingWith('no-restricted-syntax');
const rejections = async (source: string) => (await lint(source, 'packages/pull-requests/src/domain/index.ts')).length;

test('aValueExportedFromAFeatureThroughTheIndexFailsLint', async () => {
  const found = await rejections("export { queryPullRequestCount } from './features/count/count-query.ts';\n");

  expect(found).toBe(1);
});

test('everythingExportedFromAFeatureThroughTheIndexFailsLint', async () => {
  const found = await rejections("export * from './features/explain/explain-pull-request.ts';\n");

  expect(found).toBe(1);
});

test('aValueImportedFromAFeatureIntoTheIndexFailsLint', async () => {
  const found = await rejections(
    "import { queryPullRequestCount } from './features/count/count-query.ts';\nexport { queryPullRequestCount };\n",
  );

  expect(found).toBe(1);
});

test('aTypeExportedFromAFeatureThroughTheIndexIsAllowed', async () => {
  const found = await rejections(
    [
      "export type { ExportOutcome } from './features/export-history/export-history.ts';",
      "export { type Explanation } from './features/explain/explain-pull-request.ts';",
      '',
    ].join('\n'),
  );

  expect(found).toBe(0);
});

test('aValueExportedFromOutsideTheFeaturesThroughTheIndexIsAllowed', async () => {
  const found = await rejections(
    "export { createPullRequestMetricUseCases } from './pull-request-metric-use-cases.ts';\n",
  );

  expect(found).toBe(0);
});
