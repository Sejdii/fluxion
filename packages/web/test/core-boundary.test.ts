import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const CORE = {
  'packages/core/src/index.ts': "export { draw } from './draw.js';",
  'packages/core/src/draw.ts': 'export const draw = 1;',
};

test('aCoreTestImportingPastTheIndexIsAllowed', async () => {
  const found = await violations({
    ...CORE,
    'packages/core/test/draw.test.ts': "import { draw } from '../src/draw.js';\nexport const x = draw;",
  });

  expect(found).toEqual([]);
});

test('anotherPackageImportingTheIndexIsAllowed', async () => {
  const found = await violations({
    ...CORE,
    'packages/cli/src/program.ts': "import { draw } from '../../core/src/index.js';\nexport const x = draw;",
  });

  expect(found).toEqual([]);
});

test('anotherPackageImportingPastTheIndexFailsTheDependencyRule', async () => {
  const found = await violations({
    ...CORE,
    'packages/cli/src/program.ts': "import { draw } from '../../core/src/draw.js';\nexport const x = draw;",
  });

  expect(found).toEqual(['core-internals-only-inside-core']);
});
