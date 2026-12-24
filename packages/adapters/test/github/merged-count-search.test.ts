import type { RepositoryRef } from '@fluxion/core';
import { expect, test } from 'vitest';
import type { GithubApi, GraphqlVariables } from '../../src/github/github-api.js';
import { GitHubPullRequestSource } from '../../src/index.js';

const repository: RepositoryRef = { host: 'github.com', owner: 'team', name: 'web' };

test('theCountSearchUsesTheExactFirstAndLastInstants', async () => {
  const asked: GraphqlVariables[] = [];
  const api: GithubApi = {
    executeApi: (_host, _document, variables) => {
      asked.push(variables);
      return Promise.resolve({ search: { issueCount: 7 } });
    },
  };

  const count = await new GitHubPullRequestSource(api).countMergedPullRequests(repository, {
    first: '2026-05-31T22:00:00Z',
    last: '2026-06-01T21:59:59Z',
  });

  expect(count).toBe(7);
  expect(asked).toEqual([
    { searchQuery: 'repo:team/web is:pr is:merged merged:2026-05-31T22:00:00Z..2026-06-01T21:59:59Z' },
  ]);
});
