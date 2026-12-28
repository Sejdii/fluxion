import { expect, test } from 'vitest';
import { violations } from '#test/dependency-violations.ts';

const OTHER = { 'packages/git-history/src/domain/index.ts': 'export const other = 1;' };

function otherImportedBy(path: string, specifier: string): Record<string, string> {
  return { ...OTHER, [path]: `import { other } from '${specifier}';\nexport const x = other;` };
}

test('thePullRequestsDomainImportingAnotherModuleFailsTheDependencyRules', async () => {
  const found = await violations(
    otherImportedBy('packages/pull-requests/src/domain/index.ts', '../../../git-history/src/domain/index.ts'),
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
      "import { other } from '../adapters/index.ts';\nexport const x = other;",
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
      "import { other } from '../../../cli/src/agents.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-imports-only-shared-modules']);
});

test('importingPullRequestsInternalsFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/concurrency.ts': 'export const other = 1;',
    'packages/cli/src/agents.ts':
      "import { other } from '../../pull-requests/src/domain/concurrency.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-only-via-entries']);
});

test('theWebImportingAValueFromPullRequestsFailsTheDependencyRules', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/index.ts': 'export const other = 1;',
    'packages/web/src/agents.ts':
      "import { other } from '../../pull-requests/src/domain/index.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['web-imports-only-types-from-domain']);
});

const FEATURE = 'packages/pull-requests/src/domain/features/count/count.ts';

function featureImportedBy(path: string, specifier: string): Record<string, string> {
  return {
    [FEATURE]: 'export const other = 1;',
    [path]: `import { other } from '${specifier}';\nexport const x = other;`,
  };
}

test('aPullRequestFeatureImportingAnotherFeatureFailsTheDependencyRule', async () => {
  const found = await violations(
    featureImportedBy('packages/pull-requests/src/domain/features/explain/explain.ts', '../count/count.ts'),
  );

  expect(found).toEqual(['pull-requests-features-isolated']);
});

test('sharedPullRequestCodeImportingAFeatureFailsTheDependencyRule', async () => {
  const found = await violations(
    featureImportedBy('packages/pull-requests/src/domain/metrics/registry.ts', '../features/count/count.ts'),
  );

  expect(found).toEqual(['pull-requests-features-only-behind-use-cases']);
});

test('aPullRequestUseCaseImportingAFeatureIsAllowed', async () => {
  const found = await violations(
    featureImportedBy('packages/pull-requests/src/domain/pull-request-group.ts', './features/count/count.ts'),
  );

  expect(found).toEqual([]);
});

test('sharedPullRequestCodeImportingAUseCaseFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/local-cache-use-cases.ts': 'export const other = 1;',
    'packages/pull-requests/src/domain/metrics/registry.ts':
      "import { other } from '../local-cache-use-cases.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-use-cases-only-behind-the-entry']);
});

test('thePullRequestCalendarImportingOtherPullRequestCodeFailsTheDependencyRule', async () => {
  const found = await violations({
    'packages/pull-requests/src/domain/concurrency.ts': 'export const other = 1;',
    'packages/pull-requests/src/domain/calendar/month-chunks.ts':
      "import { other } from '../concurrency.ts';\nexport const x = other;",
  });

  expect(found).toEqual(['pull-requests-calendar-isolated']);
});
