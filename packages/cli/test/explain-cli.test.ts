import { expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import type { Explanation, ExplainQuery, PullRequestMetricUseCases } from '@fluxion/pull-requests';
import { fakeDependencies, fakeMetrics } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const mergedExplanation: Explanation = {
  number: 7,
  facts: {
    readyForReviewAt: '2026-01-05T08:00:00Z',
    firstResponse: { kind: 'human', by: 'bob', at: '2026-01-05T10:00:00Z' },
    state: 'merged',
    mergedAt: '2026-01-05T18:00:00Z',
    comments: 3,
    reviewers: ['bob', 'cy'],
    agentPr: 'agent',
    openedByAgent: false,
    agents: ['claude'],
  },
  values: [
    { metric: 'reviewWaitingTime', unit: 'hours', value: 2 },
    { metric: 'comments', value: 3 },
  ],
};

const unmergedExplanation: Explanation = {
  number: 8,
  facts: {
    readyForReviewAt: '2026-01-05T08:00:00Z',
    firstResponse: { kind: 'none' },
    state: 'notMerged',
    comments: 0,
    reviewers: [],
    agentPr: 'unknown',
    openedByAgent: false,
    agents: [],
  },
};

async function run(
  args: string[],
  explainCase: PullRequestMetricUseCases['explain'] = () => Promise.resolve(mergedExplanation),
) {
  const outcome = { code: -1, stdout: '', stderr: '', explained: [] as ExplainQuery[] };
  const dependencies = fakeDependencies({
    metrics: fakeMetrics({
      explain: (request: ExplainQuery) => {
        outcome.explained.push(request);
        return explainCase(request);
      },
    }),
  });
  return Object.assign(outcome, await outcomeOf(dependencies, args));
}

test('explainPrintsTheFactsAndValuesOfAMergedPullRequest', async () => {
  const outcome = await run(['pr', 'explain', '7']);

  expect(outcome.stdout).toBe(
    [
      'pull request #7 (merged)',
      '',
      'facts',
      '  ready for review   2026-01-05T08:00:00Z',
      '  first response     2026-01-05T10:00:00Z by bob',
      '  merged             2026-01-05T18:00:00Z',
      '  comments counted   3',
      '  reviewers counted  2 (bob, cy)',
      '  agent PR           yes (claude)',
      '',
      'values',
      '  reviewWaitingTime  2 hours',
      '  comments           3',
      '',
    ].join('\n'),
  );
});

test('explainSucceedsWithExitCode0AndNothingOnStderr', async () => {
  const outcome = await run(['pr', 'explain', '7']);

  expect({ code: outcome.code, stderr: outcome.stderr }).toEqual({ code: 0, stderr: '' });
});

test('explainPassesThePullRequestNumberToTheUseCase', async () => {
  const outcome = await run(['pr', 'explain', '7']);

  expect(outcome.explained).toEqual([{ number: 7 }]);
});

test('explainPrintsNotMergedNoValuesForAnUnmergedPullRequest', async () => {
  const outcome = await run(['pr', 'explain', '8'], () => Promise.resolve(unmergedExplanation));

  expect(outcome.stdout).toBe(
    [
      'pull request #8 (not merged)',
      '',
      'facts',
      '  ready for review   2026-01-05T08:00:00Z',
      '  first response     none yet',
      '  merged             not merged',
      '  comments counted   0',
      '  reviewers counted  0',
      '  agent PR           unknown, its commit authors are not known',
      '',
      'not merged, no values',
      '',
    ].join('\n'),
  );
});

test('explainWithJsonPrintsTheExplanation', async () => {
  const outcome = await run(['pr', 'explain', '7', '--json']);

  expect(JSON.parse(outcome.stdout)).toEqual(mergedExplanation);
});

test('explainWithSeveralRepositoriesIsAUsageErrorWithExit1', async () => {
  const outcome = await run(['pr', 'explain', '7', '--repos', 'api,web']);

  expect({ code: outcome.code, stdout: outcome.stdout, stderr: outcome.stderr }).toEqual({
    code: 1,
    stdout: '',
    stderr: 'error: explain works on exactly one repository, got 2: api, web\n',
  });
});

test('explainWithRepeatedReposFlagsIsAUsageError', async () => {
  const outcome = await run(['pr', 'explain', '7', '--repos', 'api', '--repos', 'web']);

  expect(outcome.stderr).toBe('error: explain works on exactly one repository, got 2: api, web\n');
});

test('explainWithSeveralRepositoriesDoesNotRunTheUseCase', async () => {
  const outcome = await run(['pr', 'explain', '7', '--repos', 'api,web']);

  expect(outcome.explained).toEqual([]);
});

test('explainWithOneRepositoryPassesItToTheUseCase', async () => {
  const outcome = await run(['pr', 'explain', '7', '--repos', 'api']);

  expect(outcome.explained).toEqual([{ number: 7, repos: ['api'] }]);
});

test('explainRejectsANumberThatIsNotAPositiveInteger', async () => {
  const outcome = await run(['pr', 'explain', 'abc']);

  expect(outcome).toMatchObject({ code: 1, stdout: '', stderr: 'error: Invalid pull request number "abc"\n' });
});

test('explainDataErrorExitsWith2', async () => {
  const outcome = await run(['pr', 'explain', '7'], () =>
    Promise.reject(new DataError('Pull request #7 was not found in acme/app')),
  );

  expect(outcome).toMatchObject({ code: 2, stderr: 'error: Pull request #7 was not found in acme/app\n' });
});

test('explainNamesADeletedAccountAsTheFirstResponder', async () => {
  const deleted: Explanation = {
    ...mergedExplanation,
    facts: {
      ...mergedExplanation.facts,
      firstResponse: { kind: 'human', by: '(deleted account)', at: '2026-01-05T10:00:00Z' },
    },
  };

  const outcome = await run(['pr', 'explain', '7'], () => Promise.resolve(deleted));

  expect(outcome.stdout).toContain('first response     2026-01-05T10:00:00Z by (deleted account)');
});

test('explainNamesTheMergeAsTheFirstResponseWhenNobodyResponded', async () => {
  const merge: Explanation = {
    ...mergedExplanation,
    facts: { ...mergedExplanation.facts, firstResponse: { kind: 'merge', at: '2026-01-05T18:00:00Z' } },
  };

  const outcome = await run(['pr', 'explain', '7'], () => Promise.resolve(merge));

  expect(outcome.stdout).toContain('first response     2026-01-05T18:00:00Z (the merge)');
});

test('explainSaysNoForAPullRequestThatIsNotAnAgentPr', async () => {
  const notAgent: Explanation = {
    ...mergedExplanation,
    facts: { ...mergedExplanation.facts, agentPr: 'not-agent', agents: [] },
  };

  const outcome = await run(['pr', 'explain', '7'], () => Promise.resolve(notAgent));

  expect(outcome.stdout).toContain('agent PR           no\n');
});

test('explainWithJsonShowsThatNobodyHasRespondedYet', async () => {
  const outcome = await run(['pr', 'explain', '8', '--json'], () => Promise.resolve(unmergedExplanation));

  expect(JSON.parse(outcome.stdout)).toMatchObject({ facts: { firstResponse: { kind: 'none' } } });
});
