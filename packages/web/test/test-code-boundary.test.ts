import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

test('productionCodeImportingTestCodeFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/web/test/draw.ts': 'export const draw = 1;',
    'packages/web/src/Detail.ts': "import { draw } from '../test/draw.ts';\nexport const x = draw;",
  });

  expect(found).toEqual(['src-never-imports-tests']);
});
