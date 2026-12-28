import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

function otherImportedBy(path: string, imported: string, specifier: string): Record<string, string> {
  return {
    [imported]: 'export const other = 1;',
    [path]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

test('githubImportingThePullRequestCodeFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(
      'packages/github/src/index.ts',
      'packages/pull-requests/src/domain/index.ts',
      '../../pull-requests/src/domain/index.ts',
    ),
  );

  expect(found).toEqual(['github-imports-only-insight']);
});

test('importingGithubInternalsFailsTheDependencyRule', async () => {
  const found = await violations(
    otherImportedBy('packages/cli/src/gh.ts', 'packages/github/src/gh.ts', '../../github/src/gh.ts'),
  );

  expect(found).toEqual(['github-only-via-index']);
});

test('thePullRequestsDomainImportingGithubFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy(
      'packages/pull-requests/src/domain/index.ts',
      'packages/github/src/index.ts',
      '../../../github/src/index.ts',
    ),
  );

  expect(found.sort()).toEqual([
    'only-cli-and-pull-requests-import-github',
    'pull-requests-domain-imports-nothing-outward',
  ]);
});

test('theWebImportingGithubFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/web/src/gh.ts', 'packages/github/src/index.ts', '../../github/src/index.ts'),
  );

  expect(found.sort()).toEqual(['only-cli-and-pull-requests-import-github', 'web-no-other-packages']);
});
