import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const EXPLAINED = [
  'pull request #7 (merged)',
  '',
  'facts',
  '  ready for review   2026-03-10T09:00:00Z',
  '  first response     2026-03-10T10:00:00Z (the merge)',
  '  merged             2026-03-10T10:00:00Z',
  '  comments counted   0',
  '  reviewers counted  0',
  '  agent PR           unknown, its commit authors are not known',
  '',
  'values',
  '  prsMerged          1',
  '  reviewWaitingTime  1 hours',
  '  totalReviewTime    1 hours',
  '  prSize             1 lines',
  '  comments           0',
  '  reviewers          0',
  '  commentedPrs       0 share',
  '  agentPrs           null share',
  '',
].join('\n');

test('explainPrintsTheFactsAndValuesOfThePullRequest', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 7)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));

  const outcome = await outcomeOf(dependencies, ['pr', 'explain', '7']);

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: EXPLAINED });
});

test('explainJsonLeavesOutTheValueThatCannotBeCalculated', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 7)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));

  const { stdout } = await outcomeOf(dependencies, ['pr', 'explain', '7', '--json']);

  const { values } = JSON.parse(stdout) as { values: { metric: string }[] };
  expect(values.find(({ metric }) => metric === 'agentPrs')).toEqual({ metric: 'agentPrs', unit: 'share' });
});

test('explainJsonNamesAnAgentPrThatCannotBeJudged', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10', 7)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories }));

  const { stdout } = await outcomeOf(dependencies, ['pr', 'explain', '7', '--json']);

  expect(JSON.parse(stdout)).toMatchObject({ facts: { agentPr: 'unknown' } });
});
