import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

const OTHER = { 'packages/core/src/index.ts': 'export const other = 1;' };

function otherImportedBy(path: string, specifier: string): Record<string, string> {
  return { ...OTHER, [path]: `import { other } from '${specifier}';\nexport const x = other;` };
}

test('thePullRequestsDomainImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/pull-requests/src/domain/index.ts', '../../../core/src/index.js'),
  );

  expect(found.sort()).toEqual([
    'pull-requests-domain-imports-nothing-outward',
    'pull-requests-imports-only-shared-modules',
  ]);
});

test('thePullRequestsDomainImportingItsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/pull-requests/src/adapters/index.ts': 'export const other = 1;',
    'packages/pull-requests/src/domain/index.ts':
      "import { other } from '../adapters/index.js';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-domain-imports-nothing-outward']);
});

test('thePullRequestsDomainImportingANodeBuiltInFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/index.ts': "import { join } from 'node:path';\nexport const x = join;",
  });

  expect(found.sort()).toEqual([
    'pull-requests-domain-imports-nothing-outward',
    'pull-requests-domain-no-node-builtins',
  ]);
});

test('thePullRequestsAdaptersImportingAShellFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/cli/src/agents.ts': 'export const other = 1;',
    'packages/pull-requests/src/adapters/index.ts':
      "import { other } from '../../../cli/src/agents.js';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-imports-only-shared-modules']);
});

test('importingPullRequestsInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/concurrency.ts': 'export const other = 1;',
    'packages/cli/src/agents.ts':
      "import { other } from '../../pull-requests/src/domain/concurrency.js';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-only-via-entries']);
});

test('coreImportingThePullRequestsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/pull-requests/src/adapters/index.ts': 'export const other = 1;',
    'packages/core/src/index.ts':
      "import { other } from '../../pull-requests/src/adapters/index.js';\nexport const x = other;",
  });

  expect(found.sort()).toEqual(['core-imports-nothing-outward', 'only-cli-imports-adapters']);
});

test('theWebImportingAValueFromPullRequestsFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/index.ts': 'export const other = 1;',
    'packages/web/src/agents.ts':
      "import { other } from '../../pull-requests/src/domain/index.js';\nexport const x = other;",
  });

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});
