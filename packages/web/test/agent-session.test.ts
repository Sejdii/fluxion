import type { AgentEntry } from '@fluxion/people';
import { expect, test } from 'vitest';
import { createLoadSession } from '#src/load-session.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import { memoryStorage } from '#test/memory-storage.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aGitDashboard, aGitDashboardMetric } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';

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
    result: byGroup({
      pr: async (query) =>
        aDashboard({
          period: query.period,
          n: entries.length,
          metrics: [aDashboardMetric({ options: { onlyAuthor: query.onlyAuthor ?? false } })],
        }),
    }),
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
    query: { onlyAuthor: { pr: true } },
    results: { pr: { metrics: [{ options: { onlyAuthor: true } }] } },
  });
});

test('aChangedAgentListShowsUpInTheNumbers', async () => {
  const session = await started();

  session.addAgent('our-agent');
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ agents: [added], results: { pr: { n: 1 } } });
});

test('aRejectedEntryIsReportedAndTheDashboardStays', async () => {
  const session = await started();

  session.addAgent('two words');
  await settle();

  expect(session.getState()).toMatchObject({ agentsError: 'Invalid agent', results: { pr: { n: 0 } } });
});

test('anAgentListChangeAnsweredDuringALoadStillFinishesLoading', async () => {
  const session = await started();
  const { query } = session.getState();

  session.addAgent('our-agent');
  session.apply({ ...query!, period: 'weekly' });
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ loading: false, results: { pr: { period: 'weekly', n: 1 } } });
});

const gitGroup = aGroup({ id: 'git', label: 'Git history', description: 'Git', options: ['part', 'onlyAuthor'] });

async function startedOnGitHistory() {
  let entries: AgentEntry[] = [];
  const source = fakeSource({
    groups: async () => [gitGroup],
    agents: async () => entries,
    addAgent: async () => (entries = [added]),
    result: byGroup({
      git: async (query) =>
        aGitDashboard({
          n: entries.length,
          metrics: [aGitDashboardMetric({ options: { onlyAuthor: query.onlyAuthor ?? false } })],
        }),
    }),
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

  expect(session.getState()).toMatchObject({
    loading: false,
    results: { git: { metrics: [{ options: { onlyAuthor: true } }] } },
  });
  expect(session.getState().query?.onlyAuthor?.['pr']).toBeUndefined();
});

test('theGitHistoryModeIsKeptWhenTheSelectionChanges', async () => {
  const session = await startedOnGitHistory();
  session.chooseAgentMode(true);
  await settle();

  session.apply({ ...session.getState().query!, period: 'weekly' });
  await settle();

  expect(session.getState()).toMatchObject({ results: { git: { metrics: [{ options: { onlyAuthor: true } }] } } });
});

test('aChangedAgentListShowsUpInTheGitHistory', async () => {
  const session = await startedOnGitHistory();

  session.addAgent('our-agent');
  await settle();
  await settle();

  expect(session.getState()).toMatchObject({ results: { git: { n: 1 } } });
});

async function startedCountingLoads() {
  let loads = 0;
  const source = fakeSource({
    result: byGroup({
      pr: async (query) =>
        aDashboard({
          n: ++loads,
          metrics: [
            aDashboardMetric({
              options: { includeAgents: query.includeAgents ?? false, onlyAuthor: query.onlyAuthor ?? false },
            }),
          ],
        }),
    }),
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

  expect(session.getState()).toMatchObject({ results: { pr: { metrics: [{ options: { includeAgents: false } }] } } });
});

test('aReadingAlreadyLoadedIsNotLoadedAgain', async () => {
  const session = await includedThenLeftOut();

  expect(session.getState()).toMatchObject({ results: { pr: { n: 1 } } });
});

test('aModeChosenJustBeforeAnotherChoiceIsKept', async () => {
  const session = await startedCountingLoads();

  session.chooseAgentMode(true);
  session.apply({ ...session.getState().query!, includeAgents: true });
  await settle();

  expect(session.getState()).toMatchObject({
    results: { pr: { metrics: [{ options: { includeAgents: true, onlyAuthor: true } }] } },
  });
});

test('countingAgentsLoadsItWithoutLeavingTheDashboard', async () => {
  const session = await startedCountingLoads();

  session.chooseIncludeAgents(true);
  const meanwhile = session.getState().loading;
  await settle();

  expect({ meanwhile, ...session.getState() }).toMatchObject({
    meanwhile: false,
    query: { includeAgents: true },
    results: { pr: { metrics: [{ options: { includeAgents: true } }] } },
  });
});

test('countingAgentsDuringALoadRestartsIt', async () => {
  const session = await startedCountingLoads();

  session.apply({ ...session.getState().query!, period: 'weekly' });
  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({
    loading: false,
    results: { pr: { metrics: [{ options: { includeAgents: true } }] } },
  });
});

test('theChoiceToCountAgentsMadeOnGitHistoryIsKept', async () => {
  const session = await startedOnGitHistory();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ query: { includeAgents: true }, agentsError: null });
});

test('countingAgentsBeforeAGroupIsChosenLoadsNothing', async () => {
  const source = fakeSource({ groups: async () => [gitGroup, { ...gitGroup, id: 'pr' }] });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => today });
  session.start();
  await settle();

  session.chooseIncludeAgents(true);
  await settle();

  expect(session.getState()).toMatchObject({ query: { includeAgents: true }, agentsError: null });
  expect(session.getState().results).toEqual({});
});

test('theAgentListOpensWithItsEntries', async () => {
  const session = await started();

  session.openAgents();
  await settle();

  expect(session.getState()).toMatchObject({ agentsOpen: true, agents: [] });
});

test('theAgentListCloses', async () => {
  const session = await started();
  session.openAgents();

  session.closeAgents();

  expect(session.getState().agentsOpen).toBe(false);
});
