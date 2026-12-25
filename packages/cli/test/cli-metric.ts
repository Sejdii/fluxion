import { fakeMetrics } from '../../core/test/use-case-fakes.js';
import type { MetricQuery, MetricResult } from '@fluxion/core';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

export async function runWithMetricResult(result: MetricResult, args: string[]) {
  const requests: MetricQuery[] = [];
  const runners = fakeRunners({
    metrics: fakeMetrics({
      query: (request) => {
        requests.push(request);
        return Promise.resolve(result);
      },
    }),
  });
  return { ...(await outcomeOf(runners, args)), requests };
}
