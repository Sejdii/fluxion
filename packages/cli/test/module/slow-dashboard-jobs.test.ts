import { InMemoryLocalCache, InMemoryPullRequestSource, type LocalCacheCoverage } from '@fluxion/pull-requests';
import { InMemoryGitHistorySource, type GitDashboard } from '@fluxion/git-history';
import { afterEach, expect, test, vi } from 'vitest';
import { composeDashboard, dashboardServer, type Adapters } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const LONGER_THAN_THE_QUICK_ANSWER_MS = 2000;
const VIEW = 'period=monthly&since=2026-04-01&until=2026-04-30';
const APRIL = { since: '2026-04-01', until: '2026-04-30' };
const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);

afterEach(() => {
  vi.useRealTimers();
});

async function startedSlowly(adapters: Adapters, route: string) {
  const api = dashboardServer(await composeDashboard(adapters, {}), '/srv/web');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const answering = api.request(`${route}?${VIEW}`, { method: 'POST' });
  await vi.advanceTimersByTimeAsync(LONGER_THAN_THE_QUICK_ANSWER_MS);
  const response = await answering;
  vi.useRealTimers();
  const { jobId } = (await response.json()) as { jobId: string };
  const poll = () => api.request(`${route}/${jobId}`);
  return { status: response.status, poll };
}

async function finished(poll: () => Promise<Response>): Promise<unknown> {
  const response = await vi.waitFor(async () => {
    const answer = await poll();
    expect(answer.status).toBe(200);
    return answer;
  });
  return response.json();
}

test('aSlowGitHistoryJobIsPolledUntilItAnswersTheDashboard', async () => {
  const history = new InMemoryGitHistorySource();
  history.set('/work/web', [
    {
      committedAt: '2026-04-10T10:00:00Z',
      additions: 5,
      deletions: 2,
      isRevert: false,
      authorEmail: 'ann@acme.dev',
      coAuthorEmails: [],
    },
  ]);
  const read = history.defaultBranchCommits.bind(history);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  history.defaultBranchCommits = async (...asked) => {
    await held;
    return read(...asked);
  };

  const job = await startedSlowly(adaptersOver({ gitHistory: history, repositories }), '/api/git/jobs');
  const running = (await job.poll()).status;
  release();
  const dashboard = (await finished(job.poll)) as GitDashboard;

  expect([job.status, running]).toEqual([202, 202]);
  const changed = dashboard.metrics.find(({ id }) => id === 'linesChanged');
  expect(changed?.rows.map((row) => [row.period, row.values['total']])).toEqual([['2026-04', 7]]);
});

test('aSlowSaveOfTheViewedRangeIsPolledUntilItAnswersTheCoverage', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-04-10')]);
  const release = source.holdMonth(web, '2026-04');
  const localCache = new InMemoryLocalCache();

  const adapters = adaptersOver({ pullRequests: source, repositories, localCache });
  const job = await startedSlowly(adapters, '/api/local-cache/jobs');
  const running = (await job.poll()).status;
  release();
  const coverage = (await finished(job.poll)) as LocalCacheCoverage;

  expect([job.status, running]).toEqual([202, 202]);
  expect(coverage.repositories[0]?.cached).toEqual(['2026-04']);
  expect(localCache.savedPullRequests(web, APRIL)).toEqual([mergedOn('2026-04-10')]);
});
