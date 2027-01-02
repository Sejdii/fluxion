import { expect, test } from 'vitest';
import { checkDependencyVersions, type Manifest } from '#scripts/dependency-versions.ts';

test('shouldFindNoProblemsWhenEveryVersionComesFromTheCatalogOrTheWorkspace', () => {
  const manifests: Manifest[] = [
    {
      path: 'packages/server/package.json',
      dependencies: { hono: 'catalog:', '@fluxion/insight': 'workspace:*' },
      devDependencies: { vite: 'catalog:' },
    },
  ];

  const problems = checkDependencyVersions(manifests);

  expect(problems).toEqual([]);
});

test('shouldNameTheManifestAndDependencyOfEveryVersionDeclaredOutsideTheCatalog', () => {
  const manifests: Manifest[] = [
    { path: 'package.json', devDependencies: { typescript: '~6.0.3' } },
    {
      path: 'packages/web/package.json',
      dependencies: { react: 'catalog:', hono: '^5.0.6' },
      peerDependencies: { 'react-dom': '^19.3.1' },
      optionalDependencies: { yaml: 'catalog:other' },
    },
  ];

  const problems = checkDependencyVersions(manifests);

  expect(problems).toEqual([
    'package.json: typescript declares "~6.0.3" instead of "catalog:"',
    'packages/web/package.json: hono declares "^5.0.6" instead of "catalog:"',
    'packages/web/package.json: react-dom declares "^19.3.1" instead of "catalog:"',
    'packages/web/package.json: yaml declares "catalog:other" instead of "catalog:"',
  ]);
});
