import { InMemoryPublicHolidays } from '@fluxion/insight';
import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { InMemoryAgentListSetting, type AgentListChanges } from '@fluxion/people';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type CommitAuthor,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import type { DashboardRequest } from '#src/domain/features/dashboard/dashboard-query.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const ann = { login: 'ann', email: 'ann@acme.dev' };
const claude = { login: 'claude', email: 'noreply@anthropic.com' };

interface Facts {
  author?: string;
  commits?: CommitAuthor[] | undefined;
  month?: string;
}

let next = 0;

function pullRequest({ author = 'ann', commits = [ann], month = '2026-02' }: Facts = {}): PullRequestActivity {
  next += 1;
  return {
    number: next,
    author: new Account(author, false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: `${month}-10T12:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    commitAuthors: commits,
  };
}

function withoutCommitAuthors(author = 'ann'): PullRequestActivity {
  const full = pullRequest({ author });
  delete full.commitAuthors;
  return full;
}

function many(count: number, facts: Facts = {}): PullRequestActivity[] {
  return Array.from({ length: count }, () => pullRequest(facts));
}

interface Setup {
  changes?: AgentListChanges;
  request?: Partial<DashboardRequest>;
}

async function agentMetricOf(pullRequests: PullRequestActivity[], { changes, request = {} }: Setup = {}) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
    agentList: new InMemoryAgentListSetting(changes),
  };
  const query = { period: 'monthly', since: '2026-01-01', until: '2026-03-20', ...request };
  const dashboard = await readPullRequests(ports, query, now);
  return dashboard.metrics.find((metric) => metric.id === 'agentPrs');
}

async function rangeOf(pullRequests: PullRequestActivity[], setup: Setup = {}) {
  const metric = await agentMetricOf(pullRequests, setup);
  return { ...metric?.singleValue, panels: metric?.panels ?? [] };
}

test('oneAgentCoAuthoredCommitMakesAnAgentPr', async () => {
  const mixed = pullRequest({ commits: [ann, claude] });

  const range = await rangeOf([mixed, ...many(3)]);

  expect(range).toMatchObject({ n: 4, values: { share: 25 } });
  expect(panelOf(range, 'agent-tally')?.range).toEqual({ agent: 1, judged: 4, unjudged: 0 });
});

test('aPrAnAgentOpenedIsAnAgentPr', async () => {
  const range = await rangeOf([pullRequest({ author: 'devin-ai-integration' }), ...many(1)]);

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(1);
});

test('onlyAuthorCountsJustThePrsAnAgentOpened', async () => {
  const opened = pullRequest({ author: 'claude' });
  const coAuthored = pullRequest({ commits: [ann, claude] });

  const range = await rangeOf([opened, coAuthored], { request: { options: { onlyAuthor: true } } });

  expect(panelOf(range, 'agent-tally')?.range).toEqual({ agent: 1, judged: 2, unjudged: 0 });
});

test('theMetricSaysWhichModeItWasCountedIn', async () => {
  const included = await agentMetricOf(many(1));
  const onlyAuthor = await agentMetricOf(many(1), { request: { options: { onlyAuthor: true } } });

  expect([included?.options?.onlyAuthor, onlyAuthor?.options?.onlyAuthor]).toEqual([false, true]);
});

test('aCommitEmailMatchesWithoutAnAccountAndIgnoringCase', async () => {
  const commits = [{ email: 'NoReply@Anthropic.com' }];

  const range = await rangeOf([pullRequest({ commits })]);

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(1);
});

test('aBotSuffixOnALoginMakesNoDifference', async () => {
  const commits = [{ login: 'Devin-AI-Integration[bot]', email: 'x@y.z' }];

  const range = await rangeOf([pullRequest({ commits })]);

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(1);
});

test('dependencyBotsAreNotAgents', async () => {
  const bots = ['dependabot', 'renovate'].map((login) =>
    pullRequest({ author: login, commits: [{ login: `${login}[bot]`, email: `${login}@users.noreply.github.com` }] }),
  );

  const range = await rangeOf(bots);

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(0);
});

test('anAddedLoginCounts', async () => {
  const range = await rangeOf([pullRequest({ author: 'Our-Agent' })], {
    changes: { added: ['our-agent'], disabled: [] },
  });

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(1);
});

test('aDisabledBuiltInEntryNoLongerCounts', async () => {
  const commits = [{ email: 'noreply@anthropic.com' }];

  const range = await rangeOf([pullRequest({ commits })], {
    changes: { added: [], disabled: ['NOREPLY@anthropic.com'] },
  });

  expect(panelOf(range, 'agent-tally')?.range.agent).toBe(0);
});

test('aPrWithUnknownCommitAuthorsIsLeftOutAndReported', async () => {
  const range = await rangeOf([withoutCommitAuthors(), ...many(1, { commits: [claude] })]);

  expect(range).toMatchObject({ n: 1, values: { share: 100 } });
  expect(panelOf(range, 'agent-tally')?.range).toEqual({ agent: 1, judged: 1, unjudged: 1 });
});

test('aPrWithUnknownCommitAuthorsThatAnAgentOpenedCounts', async () => {
  const range = await rangeOf([withoutCommitAuthors('claude')]);

  expect(panelOf(range, 'agent-tally')?.range).toEqual({ agent: 1, judged: 1, unjudged: 0 });
});

test('onlyAuthorJudgesEveryPrWithUnknownCommitAuthors', async () => {
  const range = await rangeOf([withoutCommitAuthors()], { request: { options: { onlyAuthor: true } } });

  expect(panelOf(range, 'agent-tally')?.range).toEqual({ agent: 0, judged: 1, unjudged: 0 });
});

test('aPeriodWithNothingJudgedHasNoShare', async () => {
  const metric = await agentMetricOf([withoutCommitAuthors()]);

  expect(metric?.rows[1]).toMatchObject({ period: '2026-02', values: {}, n: 0 });
});

test('aPeriodIsLowSampleByItsJudgedPrs', async () => {
  const unknown = Array.from({ length: 5 }, () => withoutCommitAuthors());

  const metric = await agentMetricOf([...unknown, ...many(4)]);

  expect(metric?.rows[1]?.lowSample).toBe(true);
});

test('theTrendReadsTheShare', async () => {
  const months = ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02'];
  const pullRequests = months.flatMap((month, index) => [
    ...many(index, { month, commits: [claude] }),
    ...many(5 - index, { month }),
  ]);

  const metric = await agentMetricOf(pullRequests, { request: { since: '2025-09-01', until: '2026-02-28' } });

  expect(metric?.trend.verdict).toBe('rising');
});
