import type { Command } from '@commander-js/extra-typings';
import { UsageError } from '@fluxion/insight';
import {
  addOutsideWorkHoursFlag,
  addWorkScheduleFlags,
  repositoryPaths,
  withRepos,
  workScheduleOf,
  type CliIo,
} from '@fluxion/insight/cli';
import type { PullRequestMetricUseCases } from '#src/domain/index.ts';
import { formatExplanation, formatExplanationJson } from '#src/cli/format-explanation.ts';

function parsePullRequestNumber(text: string): number {
  if (!/^[1-9]\d*$/.test(text)) throw new UsageError(`Invalid pull request number "${text}"`);
  return Number(text);
}

function singleRepository(repos: string[] | undefined): string[] | undefined {
  const paths = repositoryPaths(repos);
  if (paths.length > 1)
    throw new UsageError(`explain works on exactly one repository, got ${paths.length}: ${paths.join(', ')}`);
  return paths;
}

export function addExplain(family: Command, metrics: Pick<PullRequestMetricUseCases, 'explain'>, io: CliIo): void {
  const explain = family
    .command('explain')
    .description('Print every metric value of one pull request with the facts behind it')
    .argument('<number>', 'pull request number')
    .option('--json', 'print JSON instead of text')
    .option('--repos <paths...>', 'the one repository to use, as a relative path');
  addWorkScheduleFlags(explain);
  addOutsideWorkHoursFlag(explain);
  explain.action(async (number, options) => {
    const paths = singleRepository(options.repos);
    const workSchedule = workScheduleOf(options);
    const request = { number: parsePullRequestNumber(number), ...(workSchedule ? { workSchedule } : {}) };
    const explanation = await metrics.explain(withRepos(request, paths));
    io.stdout(options.json ? formatExplanationJson(explanation) : formatExplanation(explanation));
  });
}
