import type { RepositoryRef } from '#src/domain/index.ts';
import { expect, test } from 'vitest';
import { GitHubPullRequestSource } from '#src/adapters/index.ts';
import { githubAnswering } from '#test/adapters/github/fake-github-api.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'team', name: 'web' };

test('theCountSearchUsesTheExactFirstAndLastInstants', async () => {
  const { api, asked } = githubAnswering(() => ({ search: { issueCount: 7 } }));

  const count = await new GitHubPullRequestSource(api).countMergedPullRequests(repository, {
    first: '2026-05-31T22:00:00Z',
    last: '2026-06-01T21:59:59Z',
  });

  expect(count).toBe(7);
  expect(asked.map(({ variables }) => variables)).toEqual([
    { searchQuery: 'repo:team/web is:pr is:merged merged:2026-05-31T22:00:00Z..2026-06-01T21:59:59Z' },
  ]);
});
