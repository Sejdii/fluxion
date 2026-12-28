import { DataError, UsageError } from '@fluxion/insight';
import type { PullRequestMetricResult, MetricQuery, PullRequestMetricUseCases } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import type { ServeRequest } from '#src/program.ts';
import { fakeDependencies, fakeMetrics } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const migrated: PullRequestMetricResult = {
  range: { since: '2026-02-01', until: '2026-04-30' },
  migration: { repositories: ['team/web'], treatedAsNew: ['team/api'], notFound: ['github.com/team/web'] },
  rows: [
    { period: '2026-02', n: 2, value: 2 },
    { period: '2026-03', n: 0, partial: true, migrationGap: true, noCountedDays: true },
    { period: '2026-04', n: 1, value: 1, partial: true, migrationGap: true, inProgress: true },
    { period: '2026-05', n: 1, value: 1, partial: true },
  ],
};

const query = ['pr', 'prsMerged', 'total', 'monthly'];

async function run(args: string[], useCase: PullRequestMetricUseCases['query'] = () => Promise.resolve(migrated)) {
  const outcome = {
    code: -1,
    stdout: '',
    stderr: '',
    requests: [] as MetricQuery[],
    served: [] as ServeRequest[],
  };
  const dependencies = fakeDependencies({
    metrics: fakeMetrics({
      query: (request: MetricQuery) => {
        outcome.requests.push(request);
        return useCase(request);
      },
    }),
    serve: (request: ServeRequest) => {
      outcome.served.push(request);
      return Promise.resolve('http://127.0.0.1:4567');
    },
  });
  return Object.assign(outcome, await outcomeOf(dependencies, args));
}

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
      '2026-04 (in progress) partial (migration)  1          1\n' +
      '2026-05 partial period                     1          1\n',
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

test('theTableDoesNotClaimAnAppliedMigrationWhenEveryRepositoryIsNew', async () => {
  const allNew = { ...migrated, migration: { repositories: [], treatedAsNew: ['team/api'], notFound: [] } };

  const outcome = await run(query, () => Promise.resolve(allNew));

  expect(outcome.stdout.startsWith('treated as new (not found on any former host): team/api\nperiod')).toBe(true);
});
