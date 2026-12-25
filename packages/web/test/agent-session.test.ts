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

async function startedCountingLoads() {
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

async function includedThenLeftOut() {
  const session = await startedCountingLoads();
  session.apply({ ...session.getState().query!, includeAgents: true });
  await settle();
  session.apply({ ...session.getState().query!, includeAgents: false });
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

test('aModeChosenJustBeforeAnotherChoiceIsKept', async () => {
  const session = await startedCountingLoads();

  session.chooseAgentMode(true);
  session.apply({ ...session.getState().query!, includeAgents: true });
  await settle();

  expect(session.getState()).toMatchObject({ dashboard: { includeAgents: true, onlyAuthor: true } });
});

async function loadingOnlyWithoutTheMode(query: Query): Promise<Dashboard> {
  if (query.onlyAuthor) throw new Error('No answer');
  return {} as Dashboard;
}

test('aModeThatFailsToLoadIsNotKept', async () => {
  const source = fakeSource({ dashboard: loadingOnlyWithoutTheMode });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseAgentMode(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentModeError: 'No answer', agentsError: null });
  expect(session.getState().query?.onlyAuthor).toBeUndefined();
});

test('countingAgentsLoadsItWithoutLeavingTheDashboard', async () => {
  const session = await startedCountingLoads();

  session.chooseIncludeAgents(true);
  const meanwhile = session.getState().loading;
  await settle();

  expect({ meanwhile, ...session.getState() }).toMatchObject({
    meanwhile: false,
    query: { includeAgents: true },
    dashboard: { includeAgents: true },
  });
});

test('countingAgentsDuringALoadRestartsIt', async () => {
  const session = await startedCountingLoads();

  session.apply({ ...session.getState().query!, period: 'weekly' });
  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, dashboard: { includeAgents: true } });
});

test('theChoiceToCountAgentsMadeOnGitHistoryIsKept', async () => {
  const session = await startedOnGitHistory();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ query: { includeAgents: true }, agentsError: null });
});

async function loadingOnlyWithoutAgents(query: Query): Promise<Dashboard> {
  if (query.includeAgents) throw new Error('No answer');
  return {} as Dashboard;
}

test('aChoiceToCountAgentsThatFailsToLoadIsReportedWithTheAgentList', async () => {
  const source = fakeSource({ dashboard: loadingOnlyWithoutAgents });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ agentsError: 'No answer', agentModeError: null });
  expect(session.getState().query?.includeAgents).toBeUndefined();
});

test('countingAgentsBeforeAGroupIsChosenLoadsNothing', async () => {
  const source = fakeSource({ groups: async () => [gitGroup, { ...gitGroup, id: 'pr' }] });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ query: { includeAgents: true }, agentsError: null });
});

test('theAgentListOpensWithItsEntriesAndCloses', async () => {
  const session = await started();

  session.openAgents();
  await settle();
  const opened = session.getState();
  session.closeAgents();

  expect(opened).toMatchObject({ agentsOpen: true, agents: [] });
  expect(session.getState().agentsOpen).toBe(false);
});
