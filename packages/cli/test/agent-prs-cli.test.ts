import { InMemoryAgentListSetting } from '@fluxion/core';
import { expect, test } from 'vitest';
import { cliWorld } from './agent-world.js';

const QUERY = ['pr', 'agentPrs', 'share', 'monthly', '--since', '2026-02-01'];

test('printsTheShareWithTheAgentPrsAndTheTotal', async () => {
  const outcome = await cliWorld()(...QUERY);

  expect(outcome.stdout).toBe(
    ['period                 agentPrs (share)  n  agent PRs', '2026-02 (in progress)  40.0%             5  2', ''].join(
      '\n',
    ),
  );
});

test('onlyAuthorCountsWhatAgentsOpened', async () => {
  const outcome = await cliWorld()(...QUERY, '--only-author', '--json');

  expect(JSON.parse(outcome.stdout)).toMatchObject({
    onlyAuthor: true,
    rows: [{ value: 20, agents: { agent: 1, judged: 5, unjudged: 0 } }],
  });
});

test('theHelpListsTheMetric', async () => {
  const outcome = await cliWorld()('pr', '--help');

  expect(outcome.stdout).toContain('agentPrs');
});

test('explainShowsWhyAPullRequestIsAnAgentPr', async () => {
  const outcome = await cliWorld()('pr', 'explain', '2');

  expect(outcome.stdout).toContain('agent PR           yes (claude)');
});

test('anAddedEntryShowsUpInTheNumbers', async () => {
  const run = cliWorld();
  await run('agent', 'add', 'Our-Agent');

  const outcome = await run(...QUERY, '--json');

  expect(JSON.parse(outcome.stdout).rows[0].value).toBe(60);
});

test('listShowsWhichEntriesAreBuiltInAddedOrDisabled', async () => {
  const run = cliWorld();
  await run('agent', 'add', 'our-agent');
  await run('agent', 'remove', 'claude');

  const outcome = await run('agent', 'list');

  expect(outcome.stdout).toMatch(/^claude +built in, disabled$/m);
  expect(outcome.stdout).toMatch(/^cursor +built in$/m);
  expect(outcome.stdout).toMatch(/^our-agent +added$/m);
});

test('addingADisabledEntryEnablesItAgain', async () => {
  const agentList = new InMemoryAgentListSetting({ added: [], disabled: ['claude'] });

  await cliWorld(agentList)('agent', 'add', 'Claude');

  expect(await agentList.get()).toEqual({ added: [], disabled: [] });
});

test('resetDropsEveryChange', async () => {
  const agentList = new InMemoryAgentListSetting({ added: ['our-agent'], disabled: ['claude'] });

  await cliWorld(agentList)('agent', 'reset');

  expect(await agentList.get()).toEqual({ added: [], disabled: [] });
});

test('removingAnUnknownEntryIsAUsageError', async () => {
  const outcome = await cliWorld()('agent', 'remove', 'nobody');

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: "nobody" is not on the agent list\n' });
});
