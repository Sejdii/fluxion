import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const OTHER = { 'packages/pull-requests/src/domain/index.ts': 'export const other = 1;' };

function workspaceFile(path: string, specifier: string): Record<string, string> {
  return { ...OTHER, [path]: `import { other } from '${specifier}';\nexport const x = other;` };
}

test('theWorkspaceDomainImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    workspaceFile('packages/workspace/src/domain/index.ts', '../../../pull-requests/src/domain/index.ts'),
  );

  expect(found.sort()).toEqual(['workspace-domain-imports-nothing-outward', 'workspace-imports-only-insight']);
});

test('theWorkspaceDomainImportingANodeBuiltInFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/workspace/src/domain/index.ts': "import { join } from 'node:path';\nexport const x = join;",
  });

  expect(found.sort()).toEqual(['workspace-domain-imports-nothing-outward', 'workspace-domain-no-node-builtins']);
});

test('importingWorkspaceInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/workspace/src/domain/default-port.ts': 'export const other = 1;',
    'packages/cli/src/port.ts':
      "import { other } from '../../workspace/src/domain/default-port.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['workspace-only-via-entries']);
});

test('theWorkspaceAdaptersImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    workspaceFile('packages/workspace/src/adapters/index.ts', '../../../pull-requests/src/domain/index.ts'),
  );

  expect(found).toEqual(['workspace-imports-only-insight']);
});

test('theServerImportingTheWorkspaceAdaptersFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/workspace/src/adapters/index.ts': 'export const other = 1;',
    'packages/server/src/index.ts':
      "import { other } from '../../workspace/src/adapters/index.ts';\nexport const x = other;",
  });

  expect(found.sort()).toEqual(['only-cli-imports-adapters', 'server-imports-only-domain']);
});

test('theWebImportingAValueFromWorkspaceFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/workspace/src/domain/index.ts': 'export const other = 1;',
    'packages/web/src/port.ts': "import { other } from '../../workspace/src/domain/index.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});
