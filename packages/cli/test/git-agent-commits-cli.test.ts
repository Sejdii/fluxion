import { expect, test } from 'vitest';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

test('helpListsAgentCommitsAndTheOnlyAuthorFlag', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', 'query', '--help']);

  expect(outcome.stdout).toContain('agentCommits only');
});
