import { InMemoryAgentListSetting, type AgentEntry } from '@fluxion/people';
import { expect, test } from 'vitest';
import { composeCli, composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { outcomeOf, printed } from '#test/run-cli.ts';

const CHANGES = { added: ['our-agent'], disabled: ['claude'] };
const NO_CHANGES = { added: [], disabled: [] };

const LISTED = [
  'agent                          entry',
  'claude                         built in, disabled',
  'noreply@anthropic.com          built in',
  'copilot                        built in',
  'copilot-swe-agent              built in',
  'copilot-pull-request-reviewer  built in',
  'codex                          built in',
  'noreply@openai.com             built in',
  'codex@openai.com               built in',
  'cursor                         built in',
  'cursoragent                    built in',
  'cursoragent@cursor.com         built in',
  'devin-ai-integration           built in',
  'google-labs-jules              built in',
  'gemini-cli                     built in',
  'gemini-code-assist             built in',
  'amazon-q-developer             built in',
  'openhands-agent                built in',
  'openhands@all-hands.dev        built in',
  'factory-droid                  built in',
  'noreply@factory.ai             built in',
  'codegen-sh                     built in',
  'our-agent                      added',
];

async function afterRunning(agentList: InMemoryAgentListSetting, ...args: string[]) {
  const outcome = await outcomeOf(composeCli(adaptersOver({ agentList })), ['agent', ...args]);
  return { outcome, stored: await agentList.get() };
}

test('agentListShowsWhichEntriesAreBuiltInAddedOrDisabled', async () => {
  const { outcome } = await afterRunning(new InMemoryAgentListSetting(CHANGES), 'list');

  expect(outcome).toEqual(printed(`${LISTED.join('\n')}\n`));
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
