import type { MetricQuery } from '@fluxion/pull-requests';
import type { CommandMetricResult } from '../src/metric-families.js';
import { fakeDependencies, fakeMetrics } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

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
