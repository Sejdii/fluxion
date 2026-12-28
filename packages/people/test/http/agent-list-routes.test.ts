import { hosted } from '@fluxion/insight/testing';
import { expect, test } from 'vitest';
import type { AgentEntry, AgentListUseCases } from '#src/domain/index.ts';
import { agentListRoutes } from '#src/http/index.ts';
import { recordingChange } from '#test/http/recording-change.ts';
import { fakeAgents } from '#test/testing.ts';

const ENTRIES: AgentEntry[] = [{ entry: 'claude', builtIn: true, disabled: false }];

function apiOver(agents: Partial<AgentListUseCases>) {
  return hosted(agentListRoutes(fakeAgents(agents)));
}

async function answerOf(response: Response) {
  return { status: response.status, body: (await response.json()) as unknown };
}

const listed = { status: 200, body: { agents: ENTRIES } };

test('theListIsRead', async () => {
  const api = apiOver({ list: () => Promise.resolve(ENTRIES) });

  expect(await answerOf(await api('/api/agents'))).toEqual(listed);
});

test('anEntryIsAdded', async () => {
  const { entries, change } = recordingChange(ENTRIES);
  const api = apiOver({ add: change });

  const response = await api('/api/agents/entries', {
    method: 'POST',
    body: JSON.stringify({ entry: 'our-agent' }),
  });

  expect({ answer: await answerOf(response), entries }).toEqual({ answer: listed, entries: ['our-agent'] });
});

test('anEntryIsRemoved', async () => {
  const { entries, change } = recordingChange(ENTRIES);
  const api = apiOver({ remove: change });

  const response = await api('/api/agents/entries?name=claude', { method: 'DELETE' });

  expect({ answer: await answerOf(response), entries }).toEqual({ answer: listed, entries: ['claude'] });
});

test('theListIsReset', async () => {
  const api = apiOver({ reset: () => Promise.resolve(ENTRIES) });

  expect(await answerOf(await api('/api/agents', { method: 'DELETE' }))).toEqual(listed);
});

test('aBodyWithoutAnEntryIsABadRequest', async () => {
  const api = apiOver({});

  const response = await api('/api/agents/entries', { method: 'POST', body: '{}' });

  expect(response.status).toBe(400);
});
