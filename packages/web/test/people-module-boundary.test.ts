import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const OTHER = { 'packages/pull-requests/src/domain/index.ts': 'export const other = 1;' };

function otherImportedBy(path: string, specifier: string): Record<string, string> {
  return { ...OTHER, [path]: `import { other } from '${specifier}';\nexport const x = other;` };
}

test('thePeopleDomainImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/people/src/domain/index.ts', '../../../pull-requests/src/domain/index.ts'),
  );

  expect(found.sort()).toEqual(['people-domain-imports-nothing-outward', 'people-imports-only-insight-and-workspace']);
});

test('thePeopleDomainImportingANodeBuiltInFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/people/src/domain/index.ts': "import { join } from 'node:path';\nexport const x = join;",
  });

  expect(found.sort()).toEqual(['people-domain-imports-nothing-outward', 'people-domain-no-node-builtins']);
});

test('importingPeopleInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/people/src/domain/agent-list.ts': 'export const other = 1;',
    'packages/cli/src/agents.ts':
      "import { other } from '../../people/src/domain/agent-list.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['people-only-via-entries']);
});

test('thePeopleAdaptersImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/people/src/adapters/index.ts', '../../../pull-requests/src/domain/index.ts'),
  );

  expect(found).toEqual(['people-imports-only-insight-and-workspace']);
});

test('theServerImportingThePeopleAdaptersFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/people/src/adapters/index.ts': 'export const other = 1;',
    'packages/server/src/index.ts':
      "import { other } from '../../people/src/adapters/index.ts';\nexport const x = other;",
  });

  expect(found.sort()).toEqual(['only-cli-imports-adapters', 'server-imports-only-domain']);
});

test('theWebImportingAValueFromPeopleFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/people/src/domain/index.ts': 'export const other = 1;',
    'packages/web/src/agents.ts': "import { other } from '../../people/src/domain/index.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});
