import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const INSIGHT = {
  'packages/core/src/insight/trend.ts': 'export const trend = 1;',
  'packages/core/src/calendar/range.ts': 'export const range = 1;',
  'packages/core/src/errors.ts': 'export const error = 1;',
};

test('insightImportingItselfTheCalendarAndTheErrorsIsAllowed', async () => {
  const found = await violations({
    ...INSIGHT,
    'packages/core/src/insight/summary.ts': [
      "import { trend } from './trend.js';",
      "import { range } from '../calendar/range.js';",
      "import { error } from '../errors.js';",
      'export const x = [trend, range, error];',
    ].join('\n'),
  });

  expect(found).toEqual([]);
});

test.each(['source/pull-request-source', 'repositories/migration', 'caching/cache', 'metrics/measurement'])(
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
