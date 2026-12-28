import type { Dashboard } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { createLoadSession } from '#src/load-session.ts';
import type { GroupQuery } from '#src/query.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import { memoryStorage } from '#test/memory-storage.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';

const today = new Date('2026-05-20T15:00:00Z');
const settle = () => new Promise((resolve) => setImmediate(resolve));

async function loadingOnlyWithoutTheMode(query: GroupQuery): Promise<Dashboard> {
  if (query.onlyAuthor) throw new Error('No answer');
  return aDashboard();
}

test('aModeThatFailsToLoadIsNotKept', async () => {
  const source = fakeSource({ result: byGroup({ pr: loadingOnlyWithoutTheMode }) });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseAgentMode(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentModeError: 'No answer', agentsError: null });
  expect(session.getState().query?.onlyAuthor?.['pr']).toBeUndefined();
});

async function loadingOnlyWithoutAgents(query: GroupQuery): Promise<Dashboard> {
  if (query.includeAgents) throw new Error('No answer');
  return aDashboard();
}

test('aChoiceToCountAgentsThatFailsToLoadIsReportedWithTheAgentList', async () => {
  const source = fakeSource({ result: byGroup({ pr: loadingOnlyWithoutAgents }) });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentsError: 'No answer', agentModeError: null });
  expect(session.getState().query?.includeAgents).toBeUndefined();
});

async function loadingOnlyWithoutTheModeButWithAgents(query: GroupQuery): Promise<Dashboard> {
  if (query.onlyAuthor) throw new Error('No answer');
  return aDashboard({ metrics: [aDashboardMetric({ options: { includeAgents: query.includeAgents ?? false } })] });
}

async function startedFailingTheMode() {
  const source = fakeSource({ result: byGroup({ pr: loadingOnlyWithoutTheModeButWithAgents }) });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return session;
}

test('aFailedReloadNeverRestoresAChoiceThatWasNotLoaded', async () => {
  const session = await startedFailingTheMode();

  session.chooseIncludeAgents(true);
  session.chooseAgentMode(true);
  await settle();

  expect(session.getState().query?.includeAgents).toBeUndefined();
});

test('aModeErrorGoesAwayOnceALaterReloadSucceeds', async () => {
  const session = await startedFailingTheMode();
  session.chooseAgentMode(true);
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentModeError: null });
});
