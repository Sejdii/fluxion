import type { CliMetricRequest, CliMetricResult } from '../src/program.js';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

export async function runWithMetricResult(result: CliMetricResult, args: string[]) {
  const requests: CliMetricRequest[] = [];
  const runners = fakeRunners({
    metric: (request) => {
      requests.push(request);
      return Promise.resolve(result);
    },
  });
  return { ...(await outcomeOf(runners, args)), requests };
}
