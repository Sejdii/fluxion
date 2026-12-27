import { fakeMetrics } from '../../core/test/use-case-fakes.js';
import type { AnyMetricResult, MetricQuery } from '@fluxion/core';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

export async function runWithMetricResult(result: AnyMetricResult, args: string[]) {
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
