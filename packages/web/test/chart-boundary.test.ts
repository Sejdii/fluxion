import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const CHART = {
  'packages/web/src/chart/index.ts': "export { draw } from './draw.js';",
  'packages/web/src/chart/draw.ts': 'export const draw = 1;',
};

test('importingTheChartIndexIsAllowed', async () => {
  const found = await violations({
    ...CHART,
    'packages/web/src/Detail.ts': "import { draw } from './chart/index.js';\nexport const x = draw;",
  });

  expect(found).toEqual([]);
});

test('importingChartInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    ...CHART,
    'packages/web/src/Detail.ts': "import { draw } from './chart/draw.js';\nexport const x = draw;",
  });

  expect(found).toEqual(['chart-module-only-via-index']);
});
