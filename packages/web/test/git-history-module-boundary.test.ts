import { expect, test } from 'vitest';
import { violations } from './dependency-violations.js';

function otherImportedBy(path: string, target: string, specifier: string): Record<string, string> {
  return {
    [target]: 'export const other = 1;',
    [path]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

const DOMAIN = 'packages/git-history/src/domain/index.ts';
const ADAPTERS = 'packages/git-history/src/adapters/index.ts';

test('gitHistoryImportingGithubFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(ADAPTERS, 'packages/github/src/index.ts', '../../../github/src/index.js'),
  );

  expect(found.sort()).toEqual(['git-history-imports-only-shared-modules', 'only-cli-and-adapters-import-github']);
});

test('gitHistoryImportingPullRequestCodeFailsTheDependencyRules', async () => {
  const found = await violations(otherImportedBy(ADAPTERS, 'packages/core/src/index.ts', '../../../core/src/index.js'));

  expect(found).toEqual(['git-history-imports-only-shared-modules']);
});

test('theGitHistoryDomainImportingItsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations(otherImportedBy(DOMAIN, ADAPTERS, '../adapters/index.js'));

  expect(found).toEqual(['git-history-domain-imports-nothing-outward']);
});

test('theGitHistoryDomainImportingANodeBuiltInFailsTheDependencyRules', async () => {
  const found = await violations({ [DOMAIN]: "import { join } from 'node:path';\nexport const x = join;" });

  expect(found.sort()).toEqual(['git-history-domain-imports-nothing-outward', 'git-history-domain-no-node-builtins']);
});

test('importingGitHistoryInternalsFailsTheDependencyRule', async () => {
  const found = await violations(
    otherImportedBy(
      'packages/cli/src/history.ts',
      'packages/git-history/src/domain/commits.ts',
      '../../git-history/src/domain/commits.js',
    ),
  );

  expect(found).toEqual(['git-history-only-via-entries']);
});

test('coreImportingGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/core/src/index.ts', DOMAIN, '../../git-history/src/domain/index.js'),
  );

  expect(found).toEqual(['core-imports-nothing-outward']);
});

test('thePullRequestAdaptersImportingGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/adapters/src/index.ts', DOMAIN, '../../git-history/src/domain/index.js'),
  );

  expect(found).toEqual(['adapters-never-import-git-history']);
});

test('theWebImportingAValueFromGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/web/src/history.ts', DOMAIN, '../../git-history/src/domain/index.js'),
  );

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});

test('gitHistoryImportingPullRequestsFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(
      ADAPTERS,
      'packages/pull-requests/src/domain/index.ts',
      '../../../pull-requests/src/domain/index.js',
    ),
  );

  expect(found).toEqual(['git-history-imports-only-shared-modules']);
});

test('pullRequestsImportingGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/pull-requests/src/adapters/index.ts', DOMAIN, '../../../git-history/src/domain/index.js'),
  );

  expect(found).toEqual(['pull-requests-imports-only-shared-modules']);
});
