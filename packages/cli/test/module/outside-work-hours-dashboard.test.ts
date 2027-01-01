import { Account, InMemoryPullRequestSource } from '@fluxion/pull-requests';
import type { GroupResult } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

test('theReviewTimeMapCountsItsTimesOutsideHours', async () => {
  const source = new InMemoryPullRequestSource();
  const review = { actor: new Account('bob', false), at: '2026-03-09T07:00:00Z', hasBody: false };
  const timeline = { createdAt: '2026-03-09T06:00:00Z', mergedAt: '2026-03-09T20:00:00Z', reviews: [review] };
  source.set(web, [{ ...mergedOn('2026-03-09'), ...timeline }]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const adapters = adaptersOver({ pullRequests: source, repositories });
  const workSchedule = {
    days: ['mon' as const],
    start: '08:00',
    end: '16:00',
    timeZone: 'UTC',
    outsideHours: true as const,
  };
  const api = dashboardServer(await composeDashboard(adapters, { workSchedule }), '/srv/web');

  const response = await api.request('/api/pr/jobs?period=monthly&since=2026-03-01&until=2026-03-31', {
    method: 'POST',
  });
  const body = (await response.json()) as GroupResult;

  expect(response.status).toBe(200);
  expect(JSON.stringify(body)).toContain('"waitingHours":1,"completionHours":5,"totalHours":6');
});
