import type {
  AgentListUseCases,
  DashboardPortUseCases,
  DashboardUseCases,
  HistoryExportUseCases,
  LocalCacheUseCases,
  MetricQueries,
  PullRequestGroup,
  PullRequestMetricUseCases,
  SprintUseCases,
} from '../src/index.js';

const unused = () => Promise.reject(new Error('not used'));

export function fakeSprint(overrides: Partial<SprintUseCases> = {}): SprintUseCases {
  return { show: unused, set: unused, reset: unused, ...overrides };
}

export function fakeAgents(overrides: Partial<AgentListUseCases> = {}): AgentListUseCases {
  return { list: unused, add: unused, remove: unused, reset: unused, ...overrides };
}

export function fakeDashboardPort(overrides: Partial<DashboardPortUseCases> = {}): DashboardPortUseCases {
  return { show: unused, set: unused, reset: unused, choose: unused, ...overrides };
}

export function fakeHistoryExport(overrides: Partial<HistoryExportUseCases> = {}): HistoryExportUseCases {
  return { exportFormer: unused, ...overrides };
}

export function fakeMetrics(overrides: Partial<PullRequestMetricUseCases> = {}): {
  pr: PullRequestMetricUseCases;
  git: MetricQueries;
} {
  const pr = { query: unused, explain: unused, ...overrides };
  return { pr, git: { query: pr.query } };
}

export function fakePullRequests(overrides: Partial<Pick<PullRequestGroup, 'count'>> = {}) {
  return { count: unused, ...overrides };
}

export function fakeLocalCache(overrides: Partial<LocalCacheUseCases> = {}): LocalCacheUseCases {
  return {
    status: unused,
    storage: unused,
    clear: unused,
    turnAutoSave: unused,
    saveRange: unused,
    saveViewedRange: unused,
    ...overrides,
  };
}

export function fakeDashboard(overrides: Partial<DashboardUseCases> = {}): DashboardUseCases {
  return {
    timeZone: null,
    groupIds: ['pr', 'git'],
    read: unused,
    refresh: unused,
    repositories: unused,
    groups: unused,
    ...overrides,
  };
}
