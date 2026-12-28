import { DataError } from '@fluxion/insight';
import type { RepositoryRef } from '#src/domain/index.ts';
import { expect, test } from 'vitest';
import { GitHubPullRequestSource } from '#src/adapters/index.ts';
import { githubAnswering } from '#test/adapters/github/fake-github-api.ts';

const repository: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };

function sourceAnswering(answer: () => unknown) {
  const { api, asked } = githubAnswering(answer);
  return { source: new GitHubPullRequestSource(api), asked };
}

test('aRepositoryThatIsFoundExistsAndIsLookedUpOnItsOwnHost', async () => {
  const { source, asked } = sourceAnswering(() => ({ repository: { id: 'R_1' } }));

  const exists = await source.repositoryExists(repository);

  expect(exists).toBe(true);
  expect(asked).toMatchObject([{ host: 'old.example.com', variables: { owner: 'team', name: 'web' } }]);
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
