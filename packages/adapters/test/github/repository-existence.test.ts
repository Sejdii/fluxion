import { DataError, type RepositoryRef } from '@fluxion/core';
import { expect, test } from 'vitest';
import type { GithubApi, GraphqlVariables } from '../../src/github/github-api.js';
import { GitHubPullRequestSource } from '../../src/index.js';

const repository: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };

function sourceAnswering(answer: () => Promise<unknown>) {
  const asked: { host: string; variables: GraphqlVariables }[] = [];
  const api: GithubApi = {
    executeApi: (host, _document, variables) => {
      asked.push({ host, variables });
      return answer();
    },
  };
  return { source: new GitHubPullRequestSource(api), asked };
}

test('aRepositoryThatIsFoundExistsAndIsLookedUpOnItsOwnHost', async () => {
  const { source, asked } = sourceAnswering(() => Promise.resolve({ repository: { id: 'R_1' } }));

  const exists = await source.repositoryExists(repository);

  expect(exists).toBe(true);
  expect(asked).toEqual([{ host: 'old.example.com', variables: { owner: 'team', name: 'web' } }]);
});

test('aRepositoryThatCannotBeResolvedDoesNotExist', async () => {
  const notFound = new DataError("gh failed: gh: Could not resolve to a Repository with the name 'team/web'.");
  const { source } = sourceAnswering(() => Promise.reject(notFound));

  expect(await source.repositoryExists(repository)).toBe(false);
});

test('anyOtherFailureOfTheLookupIsReported', async () => {
  const { source } = sourceAnswering(() => Promise.reject(new DataError('gh is not logged in to old.example.com')));

  await expect(source.repositoryExists(repository)).rejects.toThrow('gh is not logged in to old.example.com');
});
