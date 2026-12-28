import { expect, test } from 'vitest';
import { OptionNotAcceptedError } from '@fluxion/insight';
import { listMetricOptions, type MetricOption } from '@fluxion/pull-requests';
import { listGitHistoryMetricOptions } from '@fluxion/git-history';
import { fakeDependencies, fakeMetrics } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const optionOf = (family: string, name: string) =>
  (family === 'git' ? listGitHistoryMetricOptions() : listMetricOptions(family)).find(
    (option) => option.name === name,
  ) as MetricOption;

function refusing(family: string, name: string, acceptedBy: string) {
  const metric = () => Promise.reject(new OptionNotAcceptedError(optionOf(family, name), [acceptedBy]));
  return outcomeOf(fakeDependencies({ metrics: fakeMetrics({ query: metric }) }), [
    family,
    acceptedBy,
    'total',
    'monthly',
  ]);
}

test('aRefusedSwitchIsNamedByItsFlag', async () => {
  const outcome = await refusing('pr', 'onlyAuthor', 'agentPrs');

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: --only-author works only with agentPrs\n' });
});

test('aRefusedValuedOptionIsNamedByItsFlagWithTheMetricQuoted', async () => {
  const outcome = await refusing('git', 'part', 'linesChanged');

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: --part works only with "linesChanged"\n' });
});

test('theHelpNamesTheFlagOfTheLinesPart', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', '--help']);

  expect(outcome.stdout).toContain('every calendar day without a work schedule (use --part added|deleted|changed)');
});
