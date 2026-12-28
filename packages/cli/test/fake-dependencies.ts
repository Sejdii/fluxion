import { fakeDashboardPort, fakeHistoryExport, fakeLocalCache } from '@fluxion/pull-requests/testing';
import { fakeSprint } from '@fluxion/insight/testing';
import { fakeAgents } from '@fluxion/people/testing';
import type { PullRequestMetricUseCases } from '@fluxion/pull-requests';
import type { CliDependencies } from '#src/program.ts';

export function fakeMetrics(overrides: Partial<PullRequestMetricUseCases> = {}): CliDependencies['metrics'] {
  const unused = () => Promise.reject(new Error('not used'));
  const pr = { query: unused, explain: unused, ...overrides };
  return { pr, git: { query: pr.query } };
}

export function fakeDependencies(overrides: Partial<CliDependencies> = {}): CliDependencies {
  return {
    metrics: fakeMetrics(),
    localCache: fakeLocalCache(),
    history: fakeHistoryExport(),
    dashboardPort: fakeDashboardPort(),
    sprint: fakeSprint(),
    agents: fakeAgents(),
    serve: () => Promise.reject(new Error('not used')),
    ...overrides,
  };
}
