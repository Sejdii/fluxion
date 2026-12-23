import { expect, test } from 'vitest';
import { listMetricOptions, OptionNotAcceptedError, type MetricOption } from '@fluxion/core';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

const optionOf = (family: string) => listMetricOptions(family)[0] as MetricOption;

function refusing(family: string, acceptedBy: string) {
  const metric = () => Promise.reject(new OptionNotAcceptedError(optionOf(family), [acceptedBy]));
  return outcomeOf(fakeRunners({ metric }), [family, acceptedBy, 'total', 'monthly']);
}

test('aRefusedSwitchIsNamedByItsFlag', async () => {
  const outcome = await refusing('pr', 'agentPrs');

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: --only-author works only with agentPrs\n' });
});

test('aRefusedValuedOptionIsNamedByItsFlagWithTheMetricQuoted', async () => {
  const outcome = await refusing('git', 'linesChanged');

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: --part works only with "linesChanged"\n' });
});

test('theHelpNamesTheFlagOfTheLinesPart', async () => {
  const outcome = await outcomeOf(fakeRunners(), ['git', '--help']);

  expect(outcome.stdout).toContain('every calendar day without a work schedule (use --part added|deleted|changed)');
});
