import type { AgentEntry, AgentListUseCases, DashboardQuery } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createDashboardServer } from '../src/index.js';
import { fakeAgents } from '../../core/test/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';
import { recordingChange } from './recording-change.js';

const METRIC_OPTIONS = [
  { name: 'onlyAuthor', help: '' },
  { name: 'includeAgents', help: '' },
] as const;

function serverOver(overrides: Parameters<typeof fakeDependencies>[0]) {
  return createDashboardServer(fakeDependencies(overrides), { staticRoot: '/srv/web', metricOptions: METRIC_OPTIONS });
}

const ENTRIES: AgentEntry[] = [{ entry: 'claude', builtIn: true, disabled: false }];

function apiOver(agents: Partial<AgentListUseCases>) {
  return serverOver({ agents: fakeAgents(agents) });
}

async function answerOf(response: Response) {
  return { status: response.status, body: (await response.json()) as unknown };
}

const listed = { status: 200, body: { agents: ENTRIES } };

test('theModeIsARequestParameter', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ dashboard: { read } });

  await api.request('/api/pr/jobs?period=monthly&onlyAuthor=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { onlyAuthor: true } }]);
});

test('theGitHistoryModeIsARequestParameter', async () => {
  const reads: [string, DashboardQuery][] = [];
  const read = (group: string, query: DashboardQuery) => {
    reads.push([group, query]);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ dashboard: { read } });

  await api.request('/api/git/jobs?period=monthly&onlyAuthor=true', { method: 'POST' });

  expect(reads).toEqual([['git', { period: 'monthly', options: { onlyAuthor: true } }]]);
});

test('includeAgentsIsARequestParameter', async () => {
  const queries: DashboardQuery[] = [];
  const read = (_group: string, query: DashboardQuery) => {
    queries.push(query);
    return Promise.reject(new Error('answered elsewhere'));
  };
  const api = serverOver({ dashboard: { read } });

  await api.request('/api/pr/jobs?period=monthly&includeAgents=true', { method: 'POST' });

  expect(queries).toEqual([{ period: 'monthly', options: { includeAgents: true } }]);
});

test('theListIsRead', async () => {
  const api = apiOver({ list: () => Promise.resolve(ENTRIES) });

  expect(await answerOf(await api.request('/api/agents'))).toEqual(listed);
});

test('anEntryIsAdded', async () => {
  const { entries, change } = recordingChange(ENTRIES);
  const api = apiOver({ add: change });

  const response = await api.request('/api/agents/entries', {
    method: 'POST',
    body: JSON.stringify({ entry: 'our-agent' }),
  });

  expect({ answer: await answerOf(response), entries }).toEqual({ answer: listed, entries: ['our-agent'] });
});

test('anEntryIsRemoved', async () => {
  const { entries, change } = recordingChange(ENTRIES);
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
