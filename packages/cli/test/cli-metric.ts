import type { GitMetricResult, GitMetricRow } from '@fluxion/git-history';
import type { MetricQuery, PullRequestMetricResult, PullRequestMetricRow } from '@fluxion/pull-requests';
import { fakeDependencies, fakeMetrics } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

interface CommandMetricResult extends PullRequestMetricResult, GitMetricResult {
  rows: (PullRequestMetricRow & GitMetricRow)[];
}

export async function runWithMetricResult(result: CommandMetricResult, args: string[]) {
  const requests: MetricQuery[] = [];
  const dependencies = fakeDependencies({
    metrics: fakeMetrics({
      query: (request) => {
        requests.push(request);
        return Promise.resolve(result);
      },
    }),
  });
  return { ...(await outcomeOf(dependencies, args)), requests };
}
