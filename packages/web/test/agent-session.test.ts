import type { AgentEntry, Dashboard, GitDashboard, GroupAvailability } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createLoadSession } from '../src/load-session.js';
import type { Query } from '../src/query.js';
import { fakeSource } from './fake-source.js';
import { memoryStorage } from './memory-storage.js';

const today = new Date('2026-05-20T15:00:00Z');
const added: AgentEntry = { entry: 'our-agent', builtIn: false, disabled: false };
const settle = () => new Promise((resolve) => setImmediate(resolve));

async function started() {
  let entries: AgentEntry[] = [];
  const source = fakeSource({
    agents: async () => entries,
    addAgent: async (entry) => {
      if (entry.includes(' ')) throw new Error('Invalid agent');
      entries = [added];
      return entries;
    },
    dashboard: async (query) =>
      ({ period: query.period, n: entries.length, onlyAuthor: query.onlyAuthor ?? false }) as unknown as Dashboard,
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return session;
}

test('choosingAModeLoadsItWithoutLeavingTheDashboard', async () => {
  const session = await started();

  session.chooseAgentMode(true);
  const meanwhile = session.getState().loading;
  await settle();

  expect({ meanwhile, ...session.getState() }).toMatchObject({
    meanwhile: false,
    query: { onlyAuthor: true },
    dashboard: { onlyAuthor: true },
  });
});

test('aChangedAgentListShowsUpInTheNumbers', async () => {
  const session = await started();

  session.addAgent('our-agent');
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ agents: [added], dashboard: { n: 1 } });
});

test('aRejectedEntryIsReportedAndTheDashboardStays', async () => {
  const session = await started();

  session.addAgent('two words');
  await settle();

  expect(session.getState()).toMatchObject({ agentsError: 'Invalid agent', dashboard: { n: 0 } });
});

test('anAgentListChangeAnsweredDuringALoadStillFinishesLoading', async () => {
  const session = await started();
  const { query } = session.getState();

  session.addAgent('our-agent');
  session.apply({ ...query!, period: 'weekly' });
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, dashboard: { period: 'weekly', n: 1 } });
});

const gitGroup: GroupAvailability = {
  id: 'git',
  label: 'Git history',
  description: 'Git',
  chartCount: 7,
  available: true,
};

async function startedOnGitHistory() {
  let entries: AgentEntry[] = [];
  const source = fakeSource({
    groups: async () => [gitGroup],
    agents: async () => entries,
    addAgent: async () => (entries = [added]),
    gitDashboard: async (query) =>
      ({ metrics: [], n: entries.length, onlyAuthor: query.onlyAuthor ?? false }) as unknown as GitDashboard,
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return session;
}

test('theGitHistoryModeIsChosenApartFromThePullRequestMode', async () => {
  const session = await startedOnGitHistory();

  session.chooseAgentMode(true);
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, gitDashboard: { onlyAuthor: true } });
  expect(session.getState().query?.onlyAuthor).toBeUndefined();
});

test('theGitHistoryModeIsKeptWhenTheSelectionChanges', async () => {
  const session = await startedOnGitHistory();
  session.chooseAgentMode(true);
  await settle();

  session.apply({ ...session.getState().query!, period: 'weekly' });
  await settle();

  expect(session.getState()).toMatchObject({ gitDashboard: { onlyAuthor: true } });
});

test('aChangedAgentListShowsUpInTheGitHistory', async () => {
  const session = await startedOnGitHistory();

  session.addAgent('our-agent');
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ gitDashboard: { n: 1 } });
});

async function startedCountingReadings() {
  let loads = 0;
  const source = fakeSource({
    dashboard: async (query) =>
      ({
        load: ++loads,
        includeAgents: query.includeAgents ?? false,
        onlyAuthor: query.onlyAuthor ?? false,
      }) as unknown as Dashboard,
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();
  return session;
}

test('includingAgentsLoadsThatReadingWithoutLeavingTheDashboard', async () => {
  const session = await startedCountingReadings();

  session.chooseIncludeAgents(true);
  const meanwhile = session.getState().loading;
  await settle();

  expect({ meanwhile, ...session.getState() }).toMatchObject({
    meanwhile: false,
    query: { includeAgents: true },
    dashboard: { includeAgents: true },
  });
});

test('includingAgentsAndTheModeDoNotChangeEachOther', async () => {
  const session = await startedCountingReadings();

  session.chooseAgentMode(true);
  await settle();
  session.chooseIncludeAgents(true);
  await settle();
  session.chooseAgentMode(false);
  await settle();

  expect(session.getState()).toMatchObject({ dashboard: { includeAgents: true, onlyAuthor: false } });
});

async function includedThenLeftOut() {
  const session = await startedCountingReadings();
  session.chooseIncludeAgents(true);
  await settle();
  session.chooseIncludeAgents(false);
  await settle();
  return session;
}

test('leavingAgentsOutAgainNeverShowsTheOtherReading', async () => {
  const session = await includedThenLeftOut();

  expect(session.getState()).toMatchObject({ dashboard: { includeAgents: false } });
});

test('aReadingAlreadyLoadedIsNotLoadedAgain', async () => {
  const session = await includedThenLeftOut();

  expect(session.getState()).toMatchObject({ dashboard: { load: 1 } });
});

test('aSecondChoiceMadeBeforeTheFirstLoadsKeepsBoth', async () => {
  const session = await startedCountingReadings();

  session.chooseIncludeAgents(true);
  session.chooseAgentMode(true);
  await settle();

  expect(session.getState()).toMatchObject({ dashboard: { includeAgents: true, onlyAuthor: true } });
});

async function loadingOnlyWithoutAgents(query: Query): Promise<Dashboard> {
  if (query.includeAgents) throw new Error('No answer');
  return {} as Dashboard;
}

test('aChoiceThatFailsToLoadIsNotKept', async () => {
  const source = fakeSource({ dashboard: loadingOnlyWithoutAgents });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentsError: 'No answer' });
  expect(session.getState().query?.includeAgents).toBeUndefined();
});
