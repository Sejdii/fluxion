import { expect, test } from 'vitest';
import { fakeDependencies } from './fake-dependencies.ts';
import { outcomeOf } from './run-cli.ts';

test('helpListsAgentCommitsAndTheOnlyAuthorFlag', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', 'query', '--help']);

  expect(outcome.stdout).toContain('agentCommits only');
});
