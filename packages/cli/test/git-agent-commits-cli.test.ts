import { expect, test } from 'vitest';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

test('helpListsAgentCommitsAndTheOnlyAuthorFlag', async () => {
  const outcome = await outcomeOf(fakeRunners(), ['git', 'query', '--help']);

  expect(outcome.stdout).toContain('agentCommits only');
});
