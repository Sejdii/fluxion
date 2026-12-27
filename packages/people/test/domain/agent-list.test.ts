import { expect, test } from 'vitest';
import { UsageError } from '@fluxion/insight';
import {
  createAgentListUseCases,
  InMemoryAgentListSetting,
  NO_AGENT_CHANGES,
  type AgentListSetting,
} from '../../src/domain/index.ts';

const agentsOver = (agentList: AgentListSetting) => createAgentListUseCases({ agentList });
const withOwn = () => new InMemoryAgentListSetting({ added: ['our-agent'], disabled: [] });

test('theListHoldsTheBuiltInEntries', async () => {
  const entries = await agentsOver(new InMemoryAgentListSetting()).list();

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: false });
});

test('anAddedEntryIsListedAfterTheBuiltInOnes', async () => {
  const entries = await agentsOver(new InMemoryAgentListSetting()).add('our-agent');

  expect(entries.at(-1)).toEqual({ entry: 'our-agent', builtIn: false, disabled: false });
});

test('addingAnEntryTwiceKeepsOne', async () => {
  const setting = withOwn();

  await agentsOver(setting).add(' Our-Agent ');

  expect((await setting.get()).added).toEqual(['our-agent']);
});

test('addingADisabledEntryEnablesItAgain', async () => {
  const setting = new InMemoryAgentListSetting({ added: [], disabled: ['claude'] });

  await agentsOver(setting).add('Claude');

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});

test('removingAnAddedEntryDropsIt', async () => {
  const setting = withOwn();

  await agentsOver(setting).remove('OUR-AGENT');

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});

test('removingABuiltInEntryListsItAsDisabled', async () => {
  const entries = await agentsOver(new InMemoryAgentListSetting()).remove('claude');

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: true });
});

test('removingABuiltInEntryTwiceDisablesItOnce', async () => {
  const setting = new InMemoryAgentListSetting();

  await agentsOver(setting).remove('claude');
  await agentsOver(setting).remove('Claude');

  expect(await setting.get()).toEqual({ added: [], disabled: ['claude'] });
});

test('removingAnUnknownEntryIsAUsageError', async () => {
  await expect(agentsOver(new InMemoryAgentListSetting()).remove('nobody')).rejects.toThrow(
    new UsageError('"nobody" is not on the agent list'),
  );
});

test('anEntryWithASpaceIsAUsageError', async () => {
  await expect(agentsOver(new InMemoryAgentListSetting()).add('two words')).rejects.toThrow(UsageError);
});

test('resetDropsEveryChange', async () => {
  const setting = withOwn();

  await agentsOver(setting).reset();

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});
