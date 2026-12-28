import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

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
    otherImportedBy(ADAPTERS, 'packages/github/src/index.ts', '../../../github/src/index.ts'),
  );

  expect(found.sort()).toEqual(['git-history-imports-only-shared-modules', 'only-cli-and-pull-requests-import-github']);
});

test('theGitHistoryDomainImportingItsAdaptersFailsTheDependencyRules', async () => {
  const found = await violations(otherImportedBy(DOMAIN, ADAPTERS, '../adapters/index.ts'));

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
      '../../git-history/src/domain/commits.ts',
    ),
  );

  expect(found).toEqual(['git-history-only-via-entries']);
});

test('thePullRequestsDomainImportingGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/pull-requests/src/domain/index.ts', DOMAIN, '../../../git-history/src/domain/index.ts'),
  );

  expect(found.sort()).toEqual([
    'pull-requests-domain-imports-nothing-outward',
    'pull-requests-imports-only-shared-modules',
  ]);
});

test('theWebImportingAValueFromGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/web/src/history.ts', DOMAIN, '../../git-history/src/domain/index.ts'),
  );

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});

test('gitHistoryImportingPullRequestsFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(
      ADAPTERS,
      'packages/pull-requests/src/domain/index.ts',
      '../../../pull-requests/src/domain/index.ts',
    ),
  );

  expect(found).toEqual(['git-history-imports-only-shared-modules']);
});

test('pullRequestsImportingGitHistoryFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/pull-requests/src/adapters/index.ts', DOMAIN, '../../../git-history/src/domain/index.ts'),
  );

  expect(found).toEqual(['pull-requests-imports-only-shared-modules']);
});
