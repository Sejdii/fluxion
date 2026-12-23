import type { AgentEntry } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createDashboardApp, type AgentListUseCase, type DashboardQuery } from '../src/http/dashboard-app.js';
import { fakeDashboard } from './fake-dashboard.js';

const ENTRIES: AgentEntry[] = [{ entry: 'claude', builtIn: true, disabled: false }];

const unused = () => Promise.reject(new Error('not used'));

function apiOver(agents: Partial<AgentListUseCase>) {
  const fake = { list: unused, add: unused, remove: unused, reset: unused, ...agents };
  return createDashboardApp(fakeDashboard({ agents: fake }), '/srv/web');
}

async function answerOf(response: Response) {
  return { status: response.status, body: (await response.json()) as unknown };
}

const listed = { status: 200, body: { agents: ENTRIES } };

function recording() {
  const entries: string[] = [];
  const change = (entry: string) => {
    entries.push(entry);
    return Promise.resolve(ENTRIES);
  };
  return { entries, change };
}

test('theModeIsARequestParameter', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = createDashboardApp(fakeDashboard({ read }), '/srv/web');

  await api.request('/api/pr/jobs?period=monthly&onlyAuthor=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', onlyAuthor: true }]);
});

test('theListIsRead', async () => {
  const api = apiOver({ list: () => Promise.resolve(ENTRIES) });

  expect(await answerOf(await api.request('/api/agents'))).toEqual(listed);
});

test('anEntryIsAdded', async () => {
  const { entries, change } = recording();
  const api = apiOver({ add: change });

  const response = await api.request('/api/agents/entries', {
    method: 'POST',
    body: JSON.stringify({ entry: 'our-agent' }),
  });

  expect({ answer: await answerOf(response), entries }).toEqual({ answer: listed, entries: ['our-agent'] });
});

test('anEntryIsRemoved', async () => {
  const { entries, change } = recording();
  const api = apiOver({ remove: change });

  const response = await api.request('/api/agents/entries?name=claude', { method: 'DELETE' });

  expect({ answer: await answerOf(response), entries }).toEqual({ answer: listed, entries: ['claude'] });
});

test('theListIsReset', async () => {
  const api = apiOver({ reset: () => Promise.resolve(ENTRIES) });

  expect(await answerOf(await api.request('/api/agents', { method: 'DELETE' }))).toEqual(listed);
});

test('aBodyWithoutAnEntryIsABadRequest', async () => {
  const api = apiOver({});

  const response = await api.request('/api/agents/entries', { method: 'POST', body: '{}' });

  expect(response.status).toBe(400);
});
