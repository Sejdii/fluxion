import { InMemoryAgentListSetting, type AgentEntry } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeCli, composeDashboard, dashboardServer } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { outcomeOf } from '../run-cli.js';

const CHANGES = { added: ['our-agent'], disabled: ['claude'] };
const NO_CHANGES = { added: [], disabled: [] };

async function afterRunning(agentList: InMemoryAgentListSetting, ...args: string[]) {
  const outcome = await outcomeOf(composeCli(adaptersOver({ agentList })), ['agent', ...args]);
  return { outcome, stored: await agentList.get() };
}

test('agentListShowsWhichEntriesAreBuiltInAddedOrDisabled', async () => {
  const { outcome } = await afterRunning(new InMemoryAgentListSetting(CHANGES), 'list');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: expect.stringMatching(
      /^agent +entry\nclaude +built in, disabled\nnoreply@anthropic\.com +built in\n[^]*\nour-agent +added\n$/,
    ),
  });
});

test('agentRemoveForgetsAnAddedEntry', async () => {
  const result = await afterRunning(new InMemoryAgentListSetting(CHANGES), 'remove', 'our-agent');

  expect(result).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'our-agent no longer counts as an agent.\n' },
    stored: { added: [], disabled: ['claude'] },
  });
});

test('agentResetGoesBackToTheBuiltInEntries', async () => {
  const result = await afterRunning(new InMemoryAgentListSetting(CHANGES), 'reset');

  expect(result).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'The agent list is back to the built-in entries.\n' },
    stored: NO_CHANGES,
  });
});

test('deletingTheAgentListThroughTheApiGoesBackToTheBuiltInEntries', async () => {
  const agentList = new InMemoryAgentListSetting(CHANGES);
  const api = dashboardServer(await composeDashboard(adaptersOver({ agentList }), {}), '/srv/web');

  const response = await api.request('/api/agents', { method: 'DELETE' });

  const { agents } = (await response.json()) as { agents: AgentEntry[] };
  expect({
    status: response.status,
    changed: agents.filter(({ builtIn, disabled }) => !builtIn || disabled),
    stored: await agentList.get(),
  }).toEqual({ status: 200, changed: [], stored: NO_CHANGES });
});
