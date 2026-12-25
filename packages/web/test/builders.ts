import type {
  Dashboard,
  DashboardMetric,
  DashboardRow,
  DashboardSummary,
  DateRange,
  GitDashboard,
  GitDashboardMetric,
  GitDashboardRow,
  GroupAvailability,
  LocalCacheCoverage,
  LocalCacheStorage,
  LocalCacheSummary,
  MetricPresentation,
  NotEnoughPeriods,
  RepositoryOption,
  ShownSprint,
  Trend,
  TrendFigure,
  TrendLayers,
} from '@fluxion/core';

type Figure = TrendFigure & TrendLayers;
type TooFewPeriods = NotEnoughPeriods & TrendLayers;

function isTooFew(overrides: Partial<Trend>): overrides is Partial<TooFewPeriods> {
  return overrides.verdict === undefined || overrides.verdict === 'notEnoughPeriods';
}

export function aTrend(overrides: Partial<Figure> & Pick<Figure, 'verdict'>): Figure;
export function aTrend(overrides?: Partial<TooFewPeriods>): Trend;
export function aTrend(overrides: Partial<Trend> = {}): Trend {
  const layers = { smoothed: [], steps: [] };
  if (isTooFew(overrides)) return { verdict: 'notEnoughPeriods', usable: 1, needed: 6, ...layers, ...overrides };
  return {
    verdict: 'rising',
    percent: 40,
    first: { periods: ['2026-01'], value: 5 },
    last: { periods: ['2026-02'], value: 7 },
    ...layers,
    ...overrides,
  };
}

export function aPresentation(facts: Partial<MetricPresentation> = {}): MetricPresentation {
  return { name: 'A metric', help: '', preference: 'neutral', words: ['more', 'fewer'], position: 0, ...facts };
}

export function presented(
  id: string,
  facts: Partial<MetricPresentation> = {},
): Pick<DashboardMetric, 'id' | 'presentation'> {
  return { id, presentation: aPresentation({ name: id, ...facts }) };
}

function monthOf(period: string): DateRange {
  const [year, month] = period.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { since: `${period}-01`, until: `${period}-${lastDay}` };
}

export function aSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return { n: 10, values: { median: 1, p90: 2 }, ...overrides };
}

export function aDashboardRow(overrides: Partial<DashboardRow> = {}): DashboardRow {
  const period = overrides.period ?? '2026-01';
  return { period, ...monthOf(period), n: 10, values: { median: 1, p90: 2 }, ...overrides };
}

export function aDashboardMetric(overrides: Partial<DashboardMetric> = {}): DashboardMetric {
  return {
    ...presented(overrides.id ?? 'reviewWaitingTime'),
    rows: [],
    singleValue: aSummary(),
    trend: aTrend(),
    ...overrides,
  };
}

export function aDashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    period: 'monthly',
    range: { since: '2026-01-01', until: '2026-12-31' },
    n: 10,
    fetchedAt: '2026-12-31T10:00:00Z',
    lowSampleThreshold: 5,
    dayPeriodMaxMonths: 12,
    repositories: ['acme/app'],
    metrics: [],
    ...overrides,
  };
}

export function aGitDashboardRow(overrides: Partial<GitDashboardRow> = {}): GitDashboardRow {
  const period = overrides.period ?? '2026-01';
  return { period, ...monthOf(period), n: 3, values: { total: 1 }, ...overrides };
}

export function aGitDashboardMetric(overrides: Partial<GitDashboardMetric> = {}): GitDashboardMetric {
  return {
    ...presented(overrides.id ?? 'commits'),
    unit: 'commits',
    rows: [],
    singleValue: aSummary({ n: 3, values: { total: 1 } }),
    trend: aTrend(),
    ...overrides,
  };
}

export function aGitDashboard(overrides: Partial<GitDashboard> = {}): GitDashboard {
  return {
    period: 'monthly',
    range: { since: '2026-01-01', until: '2026-12-31' },
    n: 3,
    fetchedAt: '2026-12-31T10:00:00Z',
    dayPeriodMaxMonths: 12,
    repositories: ['acme/app'],
    metrics: [],
    panels: [],
    emptyMessage: 'No commits in this range',
    ...overrides,
  };
}

export function aGroup(overrides: Partial<GroupAvailability> = {}): GroupAvailability {
  return { id: 'pr', label: 'Pull requests', description: 'PRs', chartCount: 7, available: true, ...overrides };
}

export function aRepositoryOption(overrides: Partial<RepositoryOption> = {}): RepositoryOption {
  return { path: 'app', name: 'acme/app', host: 'github.com', ...overrides };
}

export function aLocalCacheSummary(overrides: Partial<LocalCacheSummary> = {}): LocalCacheSummary {
  return { autoSave: false, bytes: 0, ...overrides };
}

export function aLocalCacheStorage(overrides: Partial<LocalCacheStorage> = {}): LocalCacheStorage {
  return { autoSave: false, bytes: 0, months: 0, repositories: [], ...overrides };
}

export function aLocalCacheCoverage(overrides: Partial<LocalCacheCoverage> = {}): LocalCacheCoverage {
  return {
    months: ['2026-10'],
    inProgress: '2026-11',
    repositories: [{ repository: 'github.com/acme/app', months: ['2026-10'], cached: [] }],
    ...overrides,
  };
}

export function aShownSprint(overrides: Partial<ShownSprint> = {}): ShownSprint {
  return {
    sprint: { start: '2026-05-04', end: '2026-05-15' },
    current: { since: '2026-05-18', until: '2026-05-31' },
    days: 14,
    ...overrides,
  };
}
