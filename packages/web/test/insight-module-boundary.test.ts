import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const OTHER = { 'packages/pull-requests/src/domain/index.ts': 'export const other = 1;' };

function insightFile(path: string, specifier: string): Record<string, string> {
  return { ...OTHER, [path]: `import { other } from '${specifier}';\nexport const x = other;` };
}

test('theInsightDomainImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    insightFile('packages/insight/src/domain/index.ts', '../../../pull-requests/src/domain/index.ts'),
  );

  expect(found.sort()).toEqual(['insight-domain-imports-nothing-outward', 'insight-imports-no-other-module']);
});

test('theInsightDomainImportingANodeBuiltInFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/insight/src/domain/index.ts': "import { join } from 'node:path';\nexport const x = join;",
  });

  expect(found.sort()).toEqual(['insight-domain-imports-nothing-outward', 'insight-domain-no-node-builtins']);
});

test('importingInsightInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/insight/src/domain/sprint.ts': 'export const other = 1;',
    'packages/cli/src/sprint.ts':
      "import { other } from '../../insight/src/domain/sprint.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['insight-only-via-entries']);
});
