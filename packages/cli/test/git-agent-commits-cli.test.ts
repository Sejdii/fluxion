import { expect, test } from 'vitest';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

test('helpListsAgentCommitsAndTheOnlyAuthorFlag', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', 'query', '--help']);

  expect(outcome.stdout).toContain('agentCommits only');
});
