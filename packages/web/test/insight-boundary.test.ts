import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const INSIGHT = {
  'packages/core/src/insight/trend.ts': 'export const trend = 1;',
  'packages/core/src/calendar/range.ts': 'export const range = 1;',
};

test('insightImportingItselfAndTheCalendarIsAllowed', async () => {
  const found = await violations({
    ...INSIGHT,
    'packages/core/src/insight/summary.ts': [
      "import { trend } from './trend.js';",
      "import { range } from '../calendar/range.js';",
      'export const x = [trend, range];',
    ].join('\n'),
  });

  expect(found).toEqual([]);
});

test.each(['source/pull-request-source', 'repositories/migration', 'caching/cache', 'metrics/measurement', 'errors'])(
  'insightImportingAType_from_%s_FailsTheDependencyRule',
  async (module) => {
    const found = await violations({
      ...INSIGHT,
      [`packages/core/src/${module}.ts`]: 'export type Outside = number;',
      'packages/core/src/insight/summary.ts': `import type { Outside } from '../${module}.js';\nexport const x: Outside = 1;`,
    });

    expect(found).toEqual(['core-insight-imports-nothing-outward']);
  },
);
