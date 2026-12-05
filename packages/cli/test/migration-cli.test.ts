import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataError, UsageError, type MetricResult } from '@fluxion/core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createRunners } from '../src/config.js';
import { runCli, type CliMetricRequest, type RunMetric, type ServeRequest } from '../src/program.js';

const migrated: MetricResult = {
  range: { since: '2026-02-01', until: '2026-04-30' },
  migration: { repositories: ['team/web'], treatedAsNew: ['team/api'], notFound: ['github.com/team/web'] },
  rows: [
    { period: '2026-02', n: 2, value: 2 },
    { period: '2026-03', n: 0, value: null, partial: true, noCountedDays: true },
    { period: '2026-04', n: 1, value: 1, partial: true, inProgress: true },
  ],
};

const query = ['pr', 'prsMerged', 'total', 'monthly'];

async function run(args: string[], useCase: RunMetric = () => Promise.resolve(migrated)) {
  const outcome = {
    code: -1,
    stdout: '',
    stderr: '',
    requests: [] as CliMetricRequest[],
    served: [] as ServeRequest[],
  };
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
    serve: (request: ServeRequest) => {
      outcome.served.push(request);
      return Promise.resolve('http://127.0.0.1:4567');
    },
  };
  outcome.code = await runCli(args, runners, {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'fluxion-cli-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('theMigrationFlagReachesTheMetricQuery', async () => {
  const outcome = await run([...query, '--migration', 'config/moves.yaml']);

  expect(outcome.requests[0]?.migration).toBe('config/moves.yaml');
});

test('theMigrationFlagReachesTheDashboard', async () => {
  const outcome = await run(['--migration', 'moves.yaml']);

  expect(outcome.served).toEqual([{ open: true, migration: 'moves.yaml' }]);
});

test('theTableStatesTheMigrationAndMarksPartialPeriods', async () => {
  const outcome = await run(query);

  expect(outcome.stdout).toBe(
    'migration applied: team/web\n' +
      'treated as new (not found on any former host): team/api\n' +
      'former repositories not found: github.com/team/web\n' +
      'period                                     prsMerged  n\n' +
      '2026-02                                    2          2\n' +
      '2026-03 partial (migration)                -          -\n' +
      '2026-04 (in progress) partial (migration)  1          1\n',
  );
});

test('theJsonCarriesTheSameFacts', async () => {
  const outcome = await run([...query, '--json']);

  expect(JSON.parse(outcome.stdout)).toMatchObject({ migration: migrated.migration, rows: migrated.rows });
});

test('anInvalidDeclarationExitsWith1', async () => {
  const outcome = await run(query, () => Promise.reject(new UsageError('Migration file x is not valid YAML')));

  expect(outcome.code).toBe(1);
});

test('anUnreadableFormerRepositoryExitsWith2', async () => {
  const outcome = await run(query, () =>
    Promise.reject(new DataError('team/web: former repository a/b/c was not found')),
  );

  expect(outcome.code).toBe(2);
});

test('aMissingFileGivenByFlagFailsTheMetricQuery', async () => {
  const runners = createRunners(directory, () => new Date());

  const result = runners.metric({
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    migration: 'nope.yaml',
  });

  await expect(result).rejects.toThrow(`Migration file ${join(directory, 'nope.yaml')} was not found`);
});

test('anInvalidFileStopsTheDashboardAtStartup', async () => {
  await writeFile(join(directory, 'migration.yaml'), 'migrations: 3');
  const runners = createRunners(directory, () => new Date());

  const result = runners.serve({ open: false });

  await expect(result).rejects.toThrow('"migrations" must be a list');
});

test('theTableDoesNotClaimAnAppliedMigrationWhenEveryRepositoryIsNew', async () => {
  const allNew = { ...migrated, migration: { repositories: [], treatedAsNew: ['team/api'], notFound: [] } };

  const outcome = await run(query, () => Promise.resolve(allNew));

  expect(outcome.stdout.startsWith('treated as new (not found on any former host): team/api\nperiod')).toBe(true);
});
