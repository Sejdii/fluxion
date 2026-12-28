import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const CHART = {
  'packages/chart/src/index.ts': "export { draw } from './draw.ts';",
  'packages/chart/src/draw.ts': 'export const draw = 1;',
};

function webImporting(specifier: string): Record<string, string> {
  return { ...CHART, 'packages/web/src/Detail.ts': `import { draw } from '${specifier}';\nexport const x = draw;` };
}

test('importingTheChartIndexIsAllowed', async () => {
  const found = await violations(webImporting('../../chart/src/index.ts'));

  expect(found).toEqual([]);
});

test('importingChartInternalsFailsTheDependencyRule', async () => {
  const found = await violations(webImporting('../../chart/src/draw.ts'));

  expect(found).toEqual(['chart-module-only-via-index']);
});

test('theChartImportingAnotherModuleFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/web/src/format.ts': 'export const format = 1;',
    'packages/chart/src/index.ts': "import { format } from '../../web/src/format.ts';\nexport const x = format;",
  });

  expect(found).toEqual(['chart-imports-no-other-module']);
});
