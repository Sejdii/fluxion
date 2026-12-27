import { expect, test } from 'vitest';
import { UsageError } from '@fluxion/insight';
import { IN_MEMORY_WORK_FOLDER, InMemoryRepositoryLocator, selectRepositories } from '../../src/domain/index.ts';

const locator = new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, (paths = ['web', 'api']) =>
  paths.map((path) => ({ path, name: `acme/${path}` })),
);

test('theStartingRepositoriesAreTheOptions', async () => {
  const options = await selectRepositories(locator, ['web']).options();

  expect(options).toEqual([{ path: 'web', name: 'acme/web' }]);
});

test('withNoStartingRepositoriesEveryRepositoryOfTheFolderIsAnOption', async () => {
  const options = await selectRepositories(locator, undefined).optionsOf(undefined);

  expect(options.map(({ path }) => path)).toEqual(['web', 'api']);
});

test('requestedRepositoriesAreChosenOverTheStartingOnes', () => {
  expect(selectRepositories(locator, ['web']).chosen(['api'])).toEqual(['api']);
});

test('theStartingRepositoriesAreChosenWhenNoneIsRequested', () => {
  expect(selectRepositories(locator, ['web']).chosen(undefined)).toEqual(['web']);
});

test('anOutsideRepositoryGivenAtStartCanBeRequested', async () => {
  const options = await selectRepositories(locator, ['../outside']).optionsOf(['/work/../outside', '../outside']);

  expect(options).toHaveLength(2);
});

test('anOutsideRepositoryThatWasNotGivenAtStartIsRefused', () => {
  const selection = selectRepositories(locator, undefined);

  expect(() => selection.check(['../outside'])).toThrow(new UsageError('Repository "../outside" is outside /work'));
});
