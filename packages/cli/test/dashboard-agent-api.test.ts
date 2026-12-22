import { InMemoryAgentListSetting, type AgentEntry, type Dashboard } from '@fluxion/core';
import { expect, test } from 'vitest';
import { apiWorld } from './agent-world.js';

type Api = Awaited<ReturnType<typeof apiWorld>>;

async function agentMetric(api: Api, extra = '') {
  const response = await api.request(`/api/pr/jobs?period=monthly&since=2026-02-01${extra}`, { method: 'POST' });
  const dashboard = (await response.json()) as Dashboard;
  return dashboard.metrics.find(({ id }) => id === 'agentPrs');
}

async function entriesOf(response: Response): Promise<AgentEntry[]> {
  return ((await response.json()) as { agents: AgentEntry[] }).agents;
}

function add(api: Api, body: unknown) {
  return api.request('/api/agents/entries', { method: 'POST', body: JSON.stringify(body) });
}

test('theModeIsARequestParameter', async () => {
  const api = await apiWorld();

  const included = await agentMetric(api);
  const onlyAuthor = await agentMetric(api, '&onlyAuthor=true');

  expect([included?.singleValue.values['share'], onlyAuthor?.singleValue.values['share']]).toEqual([40, 20]);
});

test('theListIsRead', async () => {
  const api = await apiWorld();

  const entries = await entriesOf(await api.request('/api/agents'));

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: false });
});

test('anAddedEntryShowsUpInTheNumbersWithoutRestarting', async () => {
  const api = await apiWorld();
  await agentMetric(api);

  await add(api, { entry: 'our-agent' });

  expect((await agentMetric(api))?.singleValue.values['share']).toBe(60);
});

test('aBuiltInEntryIsDisabled', async () => {
  const api = await apiWorld();

  const entries = await entriesOf(await api.request('/api/agents/entries?name=claude', { method: 'DELETE' }));

  expect(entries).toContainEqual({ entry: 'claude', builtIn: true, disabled: true });
});

test('theListIsReset', async () => {
  const agentList = new InMemoryAgentListSetting({ added: ['our-agent'], disabled: [] });
  const api = await apiWorld(agentList);

  await api.request('/api/agents', { method: 'DELETE' });

  expect(await agentList.get()).toEqual({ added: [], disabled: [] });
});

test('aBodyWithoutAnEntryIsABadRequest', async () => {
  const api = await apiWorld();

  expect((await add(api, {})).status).toBe(400);
});
