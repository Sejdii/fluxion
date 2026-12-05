import { expect, test } from 'vitest';
import type { MetricResult } from '@fluxion/core';
import { runCli, type CliMetricRequest, type RunMetric } from '../src/program.js';

const result: MetricResult = {
  range: { since: '2026-01-01', until: '2026-02-28' },
  unit: 'hours',
  rows: [],
  distribution: {
    n: 20,
    bins: [
      { lower: 0, upper: 1, count: 5 },
      { lower: 1, upper: 4, count: 8 },
      { lower: 4, upper: 8, count: 3 },
      { lower: 8, upper: 24, count: 2 },
      { lower: 24, upper: 48, count: 1 },
      { lower: 48, upper: 120, count: 0 },
      { lower: 120, upper: null, count: 1 },
    ],
  },
};

const query = ['pr', 'reviewWaitingTime', 'distribution', 'overall'];

const table =
  'bin      n  share\n' +
  '0-1h     5  25%\n' +
  '1-4h     8  40%\n' +
  '4-8h     3  15%\n' +
  '8-24h    2  10%\n' +
  '24-48h   1  5%\n' +
  '48-120h  0  0%\n' +
  '120h+    1  5%\n';

async function run(args: string[], useCase: RunMetric = () => Promise.resolve(result)) {
  const outcome = { code: -1, stdout: '', stderr: '', requests: [] as CliMetricRequest[] };
  const runners = {
    metric: (request: CliMetricRequest) => {
      outcome.requests.push(request);
      return useCase(request);
    },
    explain: () => Promise.reject(new Error('not used')),
    exportHistory: () => Promise.reject(new Error('not used')),
    saveToLocalCache: () => Promise.reject(new Error('not used')),
    localCacheStatus: () => Promise.reject(new Error('not used')),
    clearLocalCache: () => Promise.reject(new Error('not used')),
    serve: () => Promise.resolve(''),
  };
  outcome.code = await runCli(args, runners, {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}

function withDistribution(
  changes: Partial<NonNullable<MetricResult['distribution']>>,
  extra: Partial<MetricResult> = {},
): MetricResult {
  return {
    ...result,
    ...extra,
    distribution: { ...(result.distribution as NonNullable<MetricResult['distribution']>), ...changes },
  };
}

test('distributionPrintsOneRowPerBinWithNAndShare', async () => {
  const outcome = await run(query);

  expect(outcome).toMatchObject({ code: 0, stderr: '', stdout: table });
  expect(outcome.requests[0]).toMatchObject({
    metric: 'reviewWaitingTime',
    statistic: 'distribution',
    period: 'overall',
  });
});

test('anEmptyDistributionPrintsNoShare', async () => {
  const empty = withDistribution({
    n: 0,
    bins: [
      { lower: 0, upper: 1, count: 0 },
      { lower: 1, upper: null, count: 0 },
    ],
  });

  const outcome = await run(query, () => Promise.resolve(empty));

  expect(outcome.stdout).toBe('bin   n  share\n0-1h  0  -\n1h+   0  -\n');
});

test('theWorkingTimeLineAppearsAboveTheTable', async () => {
  const workSchedule = { days: ['mon' as const, 'tue' as const], start: '09:00', end: '17:00', timeZone: 'UTC' };

  const outcome = await run([...query, '--work-days', 'mon,tue'], () => Promise.resolve({ ...result, workSchedule }));

  expect(outcome.stdout).toBe(`working time: mon,tue 09:00-17:00 UTC\n${table}`);
});

test('aLowSampleNoteAppearsAboveTheTable', async () => {
  const outcome = await run(query, () => Promise.resolve(withDistribution({ lowSample: true })));

  expect(outcome.stdout).toBe(`(low n)\n${table}`);
});

test('aPartialNoteAppearsBelowTheMigrationLinesAndAboveTheTable', async () => {
  const migration = { repositories: ['team/web'], treatedAsNew: [], notFound: [] };

  const outcome = await run(query, () => Promise.resolve(withDistribution({ partial: true }, { migration })));

  expect(outcome.stdout).toBe(`migration applied: team/web\npartial (migration)\n${table}`);
});

test('jsonGivesBinsInHoursWithTheTotalAndFlags', async () => {
  const flagged = withDistribution({ lowSample: true, partial: true });

  const outcome = await run([...query, '--json'], () => Promise.resolve(flagged));

  const json: unknown = JSON.parse(outcome.stdout);
  expect(json).toEqual({
    metric: 'reviewWaitingTime',
    statistic: 'distribution',
    period: 'overall',
    range: { since: '2026-01-01', until: '2026-02-28' },
    unit: 'hours',
    n: 20,
    bins: [
      { lower: 0, upper: 1, n: 5 },
      { lower: 1, upper: 4, n: 8 },
      { lower: 4, upper: 8, n: 3 },
      { lower: 8, upper: 24, n: 2 },
      { lower: 24, upper: 48, n: 1 },
      { lower: 48, upper: 120, n: 0 },
      { lower: 120, upper: null, n: 1 },
    ],
    lowSample: true,
    partial: true,
  });
});

test('jsonLeavesTheFlagsOutWhenTheyDoNotApply', async () => {
  const outcome = await run([...query, '--json']);

  const json = JSON.parse(outcome.stdout) as Record<string, unknown>;
  expect(Object.keys(json)).not.toContain('lowSample');
  expect(Object.keys(json)).not.toContain('partial');
});

test('jsonCarriesNoPeriodRows', async () => {
  const outcome = await run([...query, '--json']);

  expect(Object.keys(JSON.parse(outcome.stdout) as Record<string, unknown>)).not.toContain('rows');
});

test('prHelpListsDistributionForReviewWaitingTime', async () => {
  const outcome = await run(['pr', '--help']);

  expect(outcome.stdout).toContain(
    'reviewWaitingTime Hours from ready for review to first response (statistics: median, p90, distribution)',
  );
});
