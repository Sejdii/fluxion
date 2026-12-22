import { expect, test } from 'vitest';
import {
  agentEntries,
  InMemoryAgentListSetting,
  NO_AGENT_CHANGES,
  UsageError,
  withAgent,
  withoutAgent,
} from '../src/index.js';

const own = { added: ['our-agent'], disabled: [] };

test('anAddedEntryIsListedAfterTheBuiltInOnes', () => {
  expect(agentEntries(own).at(-1)).toEqual({ entry: 'our-agent', builtIn: false, disabled: false });
});

test('addingAnEntryTwiceKeepsOne', () => {
  expect(withAgent(own, ' Our-Agent ').added).toEqual(['our-agent']);
});

test('removingAnAddedEntryDropsIt', () => {
  expect(withoutAgent(own, 'OUR-AGENT')).toEqual(NO_AGENT_CHANGES);
});

test('removingABuiltInEntryTwiceDisablesItOnce', () => {
  const once = withoutAgent(NO_AGENT_CHANGES, 'claude');

  expect(withoutAgent(once, 'Claude')).toEqual({ added: [], disabled: ['claude'] });
});

test('anEntryWithASpaceIsAUsageError', () => {
  expect(() => withAgent(NO_AGENT_CHANGES, 'two words')).toThrow(UsageError);
});

test('aResetSettingHasNoChanges', async () => {
  const setting = new InMemoryAgentListSetting();
  await setting.set(own);

  await setting.reset();

  expect(await setting.get()).toEqual(NO_AGENT_CHANGES);
});
