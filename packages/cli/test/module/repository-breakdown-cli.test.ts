import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import { InMemoryPullRequestSource, type Migration, type RepositoryRef } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn } from '#test/module/merged-pull-request.ts';
import { outcomeOf, printed } from '#test/run-cli.ts';

const MARCH_APRIL = ['--since', '2026-03-01', '--until', '2026-04-30'];
const APRIL = ['--since', '2026-04-01', '--until', '2026-04-30'];

const repositoryOf = (name: string): RepositoryRef => ({ host: 'github.com', owner: 'acme', name });
const checkoutsOf = (names: string[]) => names.map((name) => ({ path: name, repository: repositoryOf(name) }));

function commit(committedAt: string, additions = 1, deletions = 0): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

function gitCli(histories: Record<string, CommitActivity[]>) {
  const gitHistory = new InMemoryGitHistorySource();
  Object.entries(histories).forEach(([name, commits]) => gitHistory.set(`/work/${name}`, commits));
  const repositories = locatorOf('/work', () => checkoutsOf(Object.keys(histories)));
  return composeCli(adaptersOver({ gitHistory, repositories }));
}

const twoRepositories = () =>
  gitCli({
    web: [commit('2026-03-02T10:00:00Z', 5, 2), commit('2026-04-02T10:00:00Z', 3, 0), commit('2026-04-03T10:00:00Z')],
    api: [commit('2026-04-04T10:00:00Z', 10, 0)],
  });

function prCli(migrations: Migration[] = [], former?: RepositoryRef) {
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(repositoryOf('web'), [mergedOn('2026-04-02', 2), mergedOn('2026-04-03', 3)]);
  pullRequests.set(repositoryOf('api'), [mergedOn('2026-04-04', 4)]);
  if (former) pullRequests.set(former, [mergedOn('2026-03-05', 1)]);
  const repositories = locatorOf('/work', () => checkoutsOf(['web', 'api']));
  return composeCli(adaptersOver({ pullRequests, repositories, readMigrations: () => Promise.resolve(migrations) }));
}

const table = (...lines: string[]) => printed(`${lines.join('\n')}\n`);

test('commitsHaveOneColumnPerRepositoryAfterThePooledTotal', async () => {
  const args = ['git', 'commits', 'total', 'monthly', ...MARCH_APRIL, '--by-repository'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(outcome).toEqual(
    table(
      'period   commits  acme/api  acme/web  n',
      '2026-03  1        0         1         1',
      '2026-04  3        1         2         3',
    ),
  );
});

test('theJsonRowsKeepTheirFieldsAndAddThePartOfEachRepository', async () => {
  const args = ['git', 'linesChanged', 'total', 'monthly', ...APRIL, '--by-repository', '--json'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(JSON.parse(outcome.stdout)).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ period: '2026-04', n: 3, value: 14, added: 14, deleted: 0, changed: 14, parts: [10, 4] }],
  });
});

test.each([
  ['changed', 'linesChanged         ', '21     10        11      ', []],
  ['added', 'linesChanged[added]  ', '19     10        9       ', ['--part', 'added']],
  ['deleted', 'linesChanged[deleted]', '2      0         2       ', ['--part', 'deleted']],
])('splitsLines%sOverall', async (_, heading, cells, part) => {
  const args = ['git', 'linesChanged', 'total', 'overall', ...MARCH_APRIL, ...part, '--by-repository'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(outcome.stdout.split('\n')[0]).toMatch(
    new RegExp(`^period +${heading.trim().replace('[', '\\[')} \\(lines\\)`),
  );
  expect(outcome.stdout.split('\n')[1]?.split(/ +/)).toEqual(['overall', ...cells.trim().split(/ +/), '4']);
});

test('totalLinesSplitIntoTheSizeOfEachRepository', async () => {
  const args = ['git', 'totalLines', 'total', 'monthly', '--since', '2026-02-01', '--until', '2026-04-30'];

  const outcome = await outcomeOf(twoRepositories(), [...args, '--by-repository']);

  expect(outcome).toEqual(
    table(
      'period   totalLines (lines)  acme/api  acme/web  n',
      '2026-02  -                   -         -         0',
      '2026-03  3                   0         3         1',
      '2026-04  17                  10        7         3',
    ),
  );
});

test('theSizeOfTheWholeRangeIsSplitToo', async () => {
  const args = ['git', 'totalLines', 'total', 'overall', ...MARCH_APRIL, '--by-repository'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(outcome).toEqual(
    table('period   totalLines (lines)  acme/api  acme/web  n', 'overall  17                  10        7         4'),
  );
});

test('theDailyRateIsSplitTooOverTheSameDays', async () => {
  const args = ['git', 'commits', 'perDay', 'monthly', ...APRIL, '--by-repository'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(outcome).toEqual(
    table(
      'period   commits (commits/day)  acme/api  acme/web  n',
      '2026-04  0.1                    0.03      0.07      3',
    ),
  );
});

test('theDailyRateOfLinesIsSplitWithOneDecimal', async () => {
  const args = ['git', 'linesChanged', 'perDay', 'monthly', ...APRIL, '--by-repository'];

  const outcome = await outcomeOf(twoRepositories(), args);

  expect(outcome).toEqual(
    table(
      'period   linesChanged (lines/day)  acme/api  acme/web  n',
      '2026-04  0.5                       0.3       0.1       3',
    ),
  );
});

test('everyRepositoryIsListedNeverOther', async () => {
  const names = ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const cli = gitCli(Object.fromEntries(names.map((name) => [name, [commit('2026-04-02T10:00:00Z')]])));

  const outcome = await outcomeOf(cli, ['git', 'commits', 'total', 'monthly', ...APRIL, '--by-repository']);

  expect(outcome.stdout.split('\n')[0]?.split(/ +/)).toEqual([
    'period',
    'commits',
    ...[...names].reverse().map((name) => `acme/${name}`),
    'n',
  ]);
});

test('oneRepositoryHasOneColumn', async () => {
  const cli = gitCli({ web: [commit('2026-04-02T10:00:00Z')] });

  const outcome = await outcomeOf(cli, ['git', 'commits', 'total', 'monthly', ...APRIL, '--by-repository']);

  expect(outcome).toEqual(table('period   commits  acme/web  n', '2026-04  1        1         1'));
});

test('mergedPullRequestsAreSplitByRepository', async () => {
  const outcome = await outcomeOf(prCli(), ['pr', 'prsMerged', 'total', 'overall', ...APRIL, '--by-repository']);

  expect(outcome).toEqual(
    table('period   prsMerged  acme/api  acme/web  n', 'overall  3          1         2         3'),
  );
});

test('migratedHistoryCountsUnderTheCurrentRepository', async () => {
  const former: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'site' };
  const migration: Migration = {
    repository: repositoryOf('web'),
    from: '2026-03-10',
    former: [{ repository: former, until: '2026-03-07' }],
  };
  const args = ['pr', 'prsMerged', 'total', 'monthly', ...MARCH_APRIL, '--by-repository', '--json'];

  const outcome = await outcomeOf(prCli([migration], former), args);

  expect(JSON.parse(outcome.stdout)).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ parts: [0, 1] }, { parts: [1, 2] }],
  });
});

test.each([
  [['pr', 'reviewWaitingTime', 'median']],
  [['git', 'revertRate', 'share']],
  [['git', 'agentCommits', 'share']],
])('%jHasNoBreakdown', async (query) => {
  const outcome = await outcomeOf(prCli(), [...query, 'monthly', '--by-repository']);

  expect(outcome).toMatchObject({
    code: 1,
    stdout: '',
    stderr: expect.stringContaining(`"${query[1]}" has no repository breakdown`),
  });
});

test('weekdaysHaveNoBreakdown', async () => {
  const outcome = await outcomeOf(twoRepositories(), ['git', 'commits', 'weekdays', 'overall', '--by-repository']);

  expect(outcome).toMatchObject({
    code: 1,
    stderr: 'error: Statistic "weekdays" has no repository breakdown\n',
  });
});
