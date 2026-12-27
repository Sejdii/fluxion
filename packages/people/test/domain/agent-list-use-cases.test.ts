import { expect, test } from 'vitest';
import { createAgentListUseCases, InMemoryAgentListSetting } from '../../src/domain/index.ts';

function agents() {
  return createAgentListUseCases({ agentList: new InMemoryAgentListSetting() });
}

const added = { entry: 'our-agent', builtIn: false, disabled: false };

test('anAddedEntryIsListed', async () => {
  const useCases = agents();

  await useCases.add('our-agent');

  expect(await useCases.list()).toContainEqual(added);
});

test('aRemovedEntryIsNoLongerListed', async () => {
  const useCases = agents();
  await useCases.add('our-agent');

  const entries = await useCases.remove('our-agent');

  expect(entries).not.toContainEqual(added);
});

test('resettingDropsTheAddedEntries', async () => {
  const useCases = agents();
  await useCases.add('our-agent');

  const entries = await useCases.reset();

  expect(entries).not.toContainEqual(added);
});
