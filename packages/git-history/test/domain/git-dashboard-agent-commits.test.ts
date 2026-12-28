import { expect, test } from 'vitest';
import { type AgentListChanges } from '@fluxion/people';
import { type CommitActivity } from '#src/domain/index.ts';
import type { GroupQuery } from '@fluxion/insight';
import {
  commit,
  metricById,
  NOW,
  other,
  ports,
  queryGitDashboard,
  repository,
  agentListOf,
  historyOf,
  finding,
} from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };
const ANN = 'ann@acme.dev';
const CLAUDE = 'noreply@anthropic.com';

function by(authorEmail: string, ...coAuthorEmails: string[]): CommitActivity {
  return { ...commit('2026-01-10T10:00:00Z', 1, 0), authorEmail, coAuthorEmails };
}

interface Setup {
  changes?: AgentListChanges;
  request?: Partial<GroupQuery>;
}

async function agentMetricOf(commits: CommitActivity[], { changes, request: asked = {} }: Setup = {}) {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: commits }), agentList: agentListOf(changes) }),
    { ...request, ...asked },
    NOW,
  );
  return metricById(dashboard, 'agentCommits');
}

async function rangeOf(commits: CommitActivity[], setup: Setup = {}) {
  return (await agentMetricOf(commits, setup)).singleValue;
}

test('oneAgentCoAuthorMakesAnAgentCommit', async () => {
  const range = await rangeOf([by(ANN, 'bob@acme.dev', CLAUDE), by(ANN), by(ANN), by(ANN)]);

  expect(range).toMatchObject({ n: 4, values: { share: 25 }, detail: '1 of 4 commits' });
});

test('aCommitAnAgentAuthoredIsAnAgentCommit', async () => {
  expect(await rangeOf([by(CLAUDE), by(ANN)])).toMatchObject({ values: { share: 50 } });
});

test('aGitHubNoreplyEmailIsReadAsItsLogin', async () => {
  const range = await rangeOf([
    by('198982749+Copilot@users.noreply.github.com'),
    by('devin-ai-integration[bot]@users.noreply.github.com'),
    by(ANN, '161369871+google-labs-jules[bot]@users.noreply.github.com'),
    by('49699333+dependabot[bot]@users.noreply.github.com'),
  ]);

  expect(range).toMatchObject({ values: { share: 75 } });
});

test('aLoginIsNotReadFromAnyOtherEmail', async () => {
  expect(await rangeOf([by('copilot@acme.dev')])).toMatchObject({ values: { share: 0 } });
});

test('emailsAreMatchedIgnoringCase', async () => {
  expect(await rangeOf([by('NoReply@Anthropic.com')])).toMatchObject({ values: { share: 100 } });
});

test('theAgentCommitShareFollowsTheAgentList', async () => {
  const changes = { added: ['bot@acme.dev'], disabled: [CLAUDE] };

  const range = await rangeOf([by('bot@acme.dev'), by(CLAUDE)], { changes });

  expect(range).toMatchObject({ detail: '1 of 2 commits' });
});

test('onlyAuthorIgnoresCoAuthors', async () => {
  const metric = await agentMetricOf([by(CLAUDE), by(ANN, CLAUDE)], { request: { options: { onlyAuthor: true } } });

  expect(metric).toMatchObject({ options: { onlyAuthor: true }, singleValue: { detail: '1 of 2 commits' } });
});

test('aPeriodWithoutCommitsHasNoAgentCommitShare', async () => {
  const metric = await agentMetricOf([by(CLAUDE)]);

  expect(metric.rows.map((row) => row.values['share'])).toEqual([100, undefined, undefined, undefined]);
});

test('theAgentCommitShareIsPooledOverRepositories', async () => {
  const gitPorts = ports({
    history: historyOf({ [repository.path]: [by(CLAUDE)], [other.path]: [by(ANN), by(ANN), by(ANN)] }),
    repositories: finding(repository, other),
  });

  const dashboard = await queryGitDashboard(gitPorts, request, NOW);

  expect(metricById(dashboard, 'agentCommits').singleValue).toMatchObject({ values: { share: 25 } });
});

function tenCommitsWithAgents(month: string, agents: number): CommitActivity[] {
  return Array.from({ length: 10 }, (_, index) => ({
    ...by(index < agents ? CLAUDE : ANN),
    committedAt: `${month}-10T10:00:00Z`,
  }));
}

test('theAgentCommitShareHasATrendThatLeavesOutEmptyPeriods', async () => {
  const months = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-06', '2025-07', '2025-08'];

  const metric = await agentMetricOf(months.flatMap(tenCommitsWithAgents), {
    request: { since: '2025-01-01', until: '2025-08-31' },
  });

  expect(metric.trend).toMatchObject({ verdict: 'rising', first: { periods: ['2025-01', '2025-02'] } });
});
