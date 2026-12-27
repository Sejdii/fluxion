import { expect, test, vi } from 'vitest';
import { fetchGroupResult, runJob } from '../src/api.js';
import { queryString } from '../src/query.js';
import { httpSource } from '../../pull-requests/src/web/index.js';
import { KIT } from '../src/kit.js';
import type { Query } from '../src/query.js';

const query: Omit<Query, 'onlyAuthor'> = {
  repos: ['app'],
  since: '2025-01-01',
  until: '2026-11-22',
  period: 'monthly',
};
type Answer = () => Response;

const answer =
  (status: number, body: unknown): Answer =>
  () =>
    Response.json(body, { status });
const running = (fetchedMonths: number) =>
  answer(202, { jobId: 'job-1', progress: { fetchedMonths, totalMonths: 12 } });
const done = answer(200, { n: 3 });
const gatewayTimeout: Answer = () => new Response('<html></html>', { status: 504 });
const lost: Answer = () => {
  throw new TypeError('fetch failed');
};

function serve(...answers: Answer[]) {
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    requests.push(`${init?.method ?? 'GET'} ${url.split('?')[0]}`);
    return (answers[requests.length - 1] ?? lost)();
  });
  return requests;
}

test('aQuickQueryNeedsOnlyTheStartRequest', async () => {
  const requests = serve(done);

  const dashboard = await fetchGroupResult('pr', query, false, { pollMs: 0 });

  expect([dashboard, requests]).toEqual([{ n: 3 }, ['POST /api/pr/jobs']]);
});

test('aRunningJobIsPolledUntilItsResultAndReportsProgress', async () => {
  const requests = serve(running(1), running(4), done);
  const reported: number[] = [];

  const dashboard = await fetchGroupResult('pr', query, false, {
    pollMs: 0,
    onProgress: (progress) => reported.push(progress.fetchedMonths),
  });

  expect([dashboard, reported, requests]).toEqual([
    { n: 3 },
    [1, 4],
    ['POST /api/pr/jobs', 'GET /api/pr/jobs/job-1', 'GET /api/pr/jobs/job-1'],
  ]);
});

test('aFailedJobRejectsWithItsError', async () => {
  serve(running(1), answer(502, { error: 'acme/app: boom' }));

  await expect(fetchGroupResult('pr', query, false, { pollMs: 0 })).rejects.toThrow('acme/app: boom');
});

test('anAbortedLoadStopsPolling', async () => {
  const requests = serve(running(1), running(2));
  const controller = new AbortController();

  const loading = fetchGroupResult('pr', query, false, {
    pollMs: 0,
    signal: controller.signal,
    onProgress: () => controller.abort(),
  });

  await expect(loading).rejects.toThrow(/abort/i);
  expect(requests).toEqual(['POST /api/pr/jobs']);
});

test('aPollThatIsLostOrTimesOutIsRepeated', async () => {
  serve(running(1), lost, gatewayTimeout, done);

  await expect(fetchGroupResult('pr', query, false, { pollMs: 0 })).resolves.toEqual({ n: 3 });
});

test('pollingGivesUpAfterThreeFailuresInARow', async () => {
  serve(running(1), gatewayTimeout, gatewayTimeout, gatewayTimeout, done);

  await expect(fetchGroupResult('pr', query, false, { pollMs: 0 })).rejects.toThrow('HTTP 504');
});

test('savingARangeIsAJobPolledUntilItAnswersTheCoverage', async () => {
  const requests = serve(answer(202, { jobId: 'save-1', progress: null }), answer(200, { months: [] }));

  const coverage = await httpSource({
    ...KIT,
    job: <T>(path: string, asked: string) => runJob<T>(path, asked, { pollMs: 0 }),
  }).saveRange(queryString(query, false));

  expect([coverage, requests]).toEqual([
    { months: [] },
    ['POST /api/local-cache/jobs', 'GET /api/local-cache/jobs/save-1'],
  ]);
});
