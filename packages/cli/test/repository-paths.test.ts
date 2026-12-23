import { UsageError, type RepositoryRef } from '@fluxion/core';
import { expect, test } from 'vitest';
import { dashboardRepositories, locatedRepositories } from '../src/repository-selection.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const sibling: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'sibling' };

const checkouts = new Map([
  ['.', app],
  ['..tools', sibling],
  ['/work/sibling', sibling],
  ['../sibling', sibling],
]);

const locator = locatorOf('/work/app', (paths = ['.']) =>
  paths.map((path) => ({ path, repository: checkouts.get(path)! })),
);

const outside = (path: string) => new UsageError(`Repository "${path}" is outside /work/app`);

test('theDashboardListsTheRepositoriesGivenOnTheCommandLine', async () => {
  const options = await dashboardRepositories(locator, ['../sibling']).options();

  expect(options).toEqual([{ path: '../sibling', name: 'acme/sibling', host: 'github.com' }]);
});

test('anOutsideRepositoryGivenOnTheCommandLineCanBeRequested', async () => {
  const selection = dashboardRepositories(locator, ['../sibling']);

  expect(await selection.requested(['../sibling']).find()).toEqual([sibling]);
});

test('aStartingRepositoryCanBeRequestedByAnotherSpellingOfItsPath', async () => {
  const selection = dashboardRepositories(locator, ['/work/sibling']);

  expect(await selection.requested(['../sibling']).find()).toEqual([sibling]);
});

test('anOutsideRepositoryThatWasNotGivenOnTheCommandLineIsRefused', () => {
  const selection = dashboardRepositories(locator, ['../sibling']);

  expect(() => selection.requested(['../secret'])).toThrow(outside('../secret'));
});

test('anOutsideRepositoryIsRefusedWhenNoneWasGivenOnTheCommandLine', () => {
  const selection = dashboardRepositories(locator, undefined);

  expect(() => selection.requested(['../sibling'])).toThrow(outside('../sibling'));
});

test('theOptionsOfAnOutsideRepositoryAreRefused', () => {
  const selection = dashboardRepositories(locator, undefined);

  expect(() => selection.optionsOf(['../sibling'])).toThrow(outside('../sibling'));
});

test('anInsideRepositoryWhoseNameStartsWithTwoDotsIsAccepted', async () => {
  const selection = dashboardRepositories(locator, undefined);

  expect(await selection.requested(['..tools']).find()).toEqual([sibling]);
});

test('theParentFolderIsRefused', () => {
  const selection = dashboardRepositories(locator, undefined);

  expect(() => selection.requested(['..'])).toThrow(outside('..'));
});

test('aCommandLineQueryReadsARepositoryOutsideTheFolder', async () => {
  expect(await locatedRepositories(locator, ['../sibling']).find()).toEqual([sibling]);
});
