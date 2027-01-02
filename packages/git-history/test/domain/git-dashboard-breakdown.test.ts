import { expect, test } from 'vitest';
import {
  commit,
  finding,
  historyOf,
  metricById,
  NOW,
  ports,
  queryGitDashboard,
  WEEKDAYS,
} from '#test/domain/git-read.ts';
import type { GitRepository } from '#src/domain/index.ts';

const api = { path: '/work/api', name: 'acme/api', host: 'github.com' };
const web = { path: '/work/web', name: 'acme/web', host: 'github.com' };
const idle = { path: '/work/docs', name: 'acme/docs', host: 'github.com' };

const request = { period: 'monthly', since: '2026-03-01', until: '2026-04-30' };

const history = historyOf({
  '/work/api': [commit('2026-03-02T10:00:00Z', 1, 0), commit('2026-04-02T10:00:00Z', 1, 0)],
  '/work/web': [
    commit('2026-03-03T10:00:00Z', 1, 0),
    commit('2026-03-04T10:00:00Z', 1, 0),
    commit('2026-03-05T10:00:00Z', 1, 0),
  ],
});

async function commitsOf(metricId = 'commits', repositories: GitRepository[] = [web, idle, api], extra = {}) {
  const gitPorts = ports({ history, repositories: finding(...repositories) });
  return metricById(await queryGitDashboard(gitPorts, { ...request, ...extra }, NOW), metricId);
}

test('listsEveryRepositoryAlphabeticallyWhateverTheSelectionOrder', async () => {
  const { breakdown } = await commitsOf();

  expect(breakdown).toEqual({ repositories: ['acme/api', 'acme/docs', 'acme/web'] });
});

test('splitsEachPeriodAndTheWholeRangeByRepository', async () => {
  const { rows, singleValue } = await commitsOf();

  expect(rows.map(({ values, parts }) => [values['total'], parts])).toEqual([
    [4, [1, 0, 3]],
    [1, [1, 0, 0]],
  ]);
  expect(singleValue.parts).toEqual([2, 0, 3]);
});

test('dividesEveryRepositoryByTheSameDaysForTheDailyRate', async () => {
  const { rows } = await commitsOf('commitsPerDay', [web, api], { workSchedule: WEEKDAYS });

  expect(rows[0]?.values['total']).toBeCloseTo(4 / 22);
  expect(rows[0]?.parts?.[0]).toBeCloseTo(1 / 22);
  expect(rows[0]?.parts?.[1]).toBeCloseTo(3 / 22);
});

test('tellsSameNamedRepositoriesApartByHost', async () => {
  const mirrored = { path: '/work/mirror', name: 'acme/api', host: 'git.acme.dev' };

  const { breakdown } = await commitsOf('commits', [api, web, mirrored]);

  expect(breakdown?.repositories).toEqual(['acme/api (git.acme.dev)', 'acme/api (github.com)', 'acme/web']);
});

test('tellsSameNamedFoldersWithoutARemoteApartByPath', async () => {
  const first = { path: '/work/one/app', name: 'app' };
  const second = { path: '/work/two/app', name: 'app' };

  const { breakdown } = await commitsOf('commits', [second, first]);

  expect(breakdown?.repositories).toEqual(['app (/work/one/app)', 'app (/work/two/app)']);
});

test('tellsARepositoryNamedOtherApartFromTheGroup', async () => {
  const named = { path: '/work/Other', name: 'Other' };

  const { breakdown } = await commitsOf('commits', [api, named]);

  expect(breakdown?.repositories).toEqual(['acme/api', 'Other (/work/Other)']);
});

test('hasNoBreakdownForAShare', async () => {
  const metric = await commitsOf('revertRate');

  expect([metric.breakdown, metric.rows[0]?.parts]).toEqual([undefined, undefined]);
});

test.each([
  [
    'linesChanged',
    [9, 6],
    [
      [2, 7],
      [6, 0],
    ],
  ],
  [
    'linesAdded',
    [6, 5],
    [
      [1, 5],
      [5, 0],
    ],
  ],
  [
    'linesDeleted',
    [3, 1],
    [
      [1, 2],
      [1, 0],
    ],
  ],
])('splitsEachPeriodOf%sByRepository', async (id, pooled, parts) => {
  const lines = historyOf({
    '/work/api': [commit('2026-03-02T10:00:00Z', 1, 1), commit('2026-04-02T10:00:00Z', 5, 1)],
    '/work/web': [commit('2026-03-03T10:00:00Z', 5, 2)],
  });

  const dashboard = await queryGitDashboard(ports({ history: lines, repositories: finding(web, api) }), request, NOW);
  const { rows } = metricById(dashboard, id);

  expect(rows.map(({ values }) => values['total'])).toEqual(pooled);
  expect(rows.map((row) => row.parts)).toEqual(parts);
});

test('dividesEveryRepositorysLinesByTheSameDaysForTheDailyRate', async () => {
  const { rows } = await commitsOf('linesChangedPerDay', [web, api], { workSchedule: WEEKDAYS });

  expect(rows[0]?.parts?.[0]).toBeCloseTo(1 / 22);
  expect(rows[0]?.parts?.[1]).toBeCloseTo(3 / 22);
});

test('splitsTotalLinesIntoTheSizeOfEachRepositoryAtTheEndOfEachPeriod', async () => {
  const sizes = historyOf({
    '/work/api': [commit('2025-12-01T10:00:00Z', 10, 0), commit('2026-04-02T10:00:00Z', 1, 4)],
    '/work/web': [commit('2026-04-03T10:00:00Z', 5, 0)],
  });

  const dashboard = await queryGitDashboard(
    ports({ history: sizes, repositories: finding(web, idle, api) }),
    request,
    NOW,
  );
  const { breakdown, rows, singleValue } = metricById(dashboard, 'totalLines');

  expect(breakdown).toEqual({ repositories: ['acme/api', 'acme/docs', 'acme/web'] });
  expect(rows.map(({ values, parts }) => [values['total'], parts])).toEqual([
    [10, [10, 0, 0]],
    [12, [7, 0, 5]],
  ]);
  expect(singleValue.parts).toEqual([7, 0, 5]);
});

test('hasNoPartsForAPeriodBeforeTheFirstCommitOfEveryRepository', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history, repositories: finding(web, api) }),
    { ...request, since: '2026-02-01' },
    NOW,
  );

  expect(metricById(dashboard, 'totalLines').rows[0]?.parts).toBeUndefined();
});

test('splitsTheWholeRangeDailyRateByRepository', async () => {
  const { singleValue } = await commitsOf('commitsPerDay', [web, api], { workSchedule: WEEKDAYS });

  expect(singleValue.parts?.[0]).toBeCloseTo(2 / 43);
  expect(singleValue.parts?.[1]).toBeCloseTo(3 / 43);
});
