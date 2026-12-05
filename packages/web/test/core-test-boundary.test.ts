import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const CORE = {
  'packages/core/src/index.ts': "export { draw } from './draw.js';",
  'packages/core/src/draw.ts': 'export const draw = 1;',
};

test('aCoreTestImportingTheIndexIsAllowed', async () => {
  const found = await violations({
    ...CORE,
    'packages/core/test/draw.test.ts': "import { draw } from '../src/index.js';\nexport const x = draw;",
  });

  expect(found).toEqual([]);
});

test('aCoreTestImportingPastTheIndexFailsTheDependencyRule', async () => {
  const found = await violations({
    ...CORE,
    'packages/core/test/draw.test.ts': "import { draw } from '../src/draw.js';\nexport const x = draw;",
  });

  expect(found).toEqual(['core-tests-only-via-index']);
});
