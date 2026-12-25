import { expect, test } from 'vitest';
import { InMemoryAgentListSetting, NO_AGENT_CHANGES, UsageError } from '../../../src/index.js';
import {
  addAgent,
  listAgents,
  removeAgent,
  resetAgents,
} from '../../../src/features/agent-list/agent-list-use-cases.js';

const withOwn = () => new InMemoryAgentListSetting({ added: ['our-agent'], disabled: [] });

test('theListHoldsTheBuiltInEntries', async () => {
  const entries = await listAgents(new InMemoryAgentListSetting());

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: false });
});

test('anAddedEntryIsListedAfterTheBuiltInOnes', async () => {
  const entries = await addAgent(new InMemoryAgentListSetting(), 'our-agent');

  expect(entries.at(-1)).toEqual({ entry: 'our-agent', builtIn: false, disabled: false });
});

test('addingAnEntryTwiceKeepsOne', async () => {
  const setting = withOwn();

  await addAgent(setting, ' Our-Agent ');

  expect((await setting.get()).added).toEqual(['our-agent']);
});

test('addingADisabledEntryEnablesItAgain', async () => {
  const setting = new InMemoryAgentListSetting({ added: [], disabled: ['claude'] });

  await addAgent(setting, 'Claude');

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});

test('removingAnAddedEntryDropsIt', async () => {
  const setting = withOwn();

  await removeAgent(setting, 'OUR-AGENT');

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});

test('removingABuiltInEntryListsItAsDisabled', async () => {
  const entries = await removeAgent(new InMemoryAgentListSetting(), 'claude');

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: true });
});

test('removingABuiltInEntryTwiceDisablesItOnce', async () => {
  const setting = new InMemoryAgentListSetting();

  await removeAgent(setting, 'claude');
  await removeAgent(setting, 'Claude');

  expect(await setting.get()).toEqual({ added: [], disabled: ['claude'] });
});

test('removingAnUnknownEntryIsAUsageError', async () => {
  await expect(removeAgent(new InMemoryAgentListSetting(), 'nobody')).rejects.toThrow(
    new UsageError('"nobody" is not on the agent list'),
  );
});

test('anEntryWithASpaceIsAUsageError', async () => {
  await expect(addAgent(new InMemoryAgentListSetting(), 'two words')).rejects.toThrow(UsageError);
});

test('resetDropsEveryChange', async () => {
  const setting = withOwn();

  await resetAgents(setting);

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});
