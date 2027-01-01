import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import type { GroupResult, WorkSchedule } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { mergedOnTimeline, web } from '#test/module/merged-pull-request.ts';

const jobHours: WorkSchedule = { days: ['mon'], start: '08:00', end: '16:00', timeZone: 'UTC', outsideHours: true };

async function dashboardFor(parameters: string, workSchedule: WorkSchedule): Promise<GroupResult> {
  const source = new InMemoryPullRequestSource();
  const timeline = { ready: '2026-03-09T06:00:00Z', reviewed: '2026-03-09T07:00:00Z', merged: '2026-03-09T20:00:00Z' };
  source.set(web, [mergedOnTimeline(timeline)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const adapters = adaptersOver({ pullRequests: source, repositories });
  const api = dashboardServer(await composeDashboard(adapters, { workSchedule }), '/srv/web');
  const url = `/api/pr/jobs?period=monthly&since=2026-03-01&until=2026-03-31&${parameters}`;

  const response = await api.request(url, { method: 'POST' });

  expect(response.status).toBe(200);
  return (await response.json()) as GroupResult;
}

test('theReviewTimeMapCountsItsTimesOutsideHours', async () => {
  const body = await dashboardFor('', jobHours);

  expect(JSON.stringify(body)).toContain('"waitingHours":1,"completionHours":5,"totalHours":6');
});

test.each([
  { parameters: 'outsideWorkHours=true&workDays=mon&workHours=08:00-16:00&timezone=UTC', total: 6, outside: true },
  { parameters: 'workDays=mon&workHours=08:00-16:00&timezone=UTC', total: 8, outside: undefined },
])('theApiRequestOverridesTheStartScheduleWith"$parameters"', async ({ parameters, total, outside }) => {
  const body = await dashboardFor(parameters, { ...jobHours, start: '00:00', end: '23:00' });

  expect(body.workSchedule?.outsideHours).toBe(outside);
  expect(body.workSchedule?.start).toBe('08:00');
  expect(JSON.stringify(body)).toContain(`"totalHours":${total}`);
});

test('theApiReportsTheOutsideDayLength', async () => {
  const body = await dashboardFor('', jobHours);

  expect(body.dayHours).toBe(16);
});

test('workScheduleOffSwitchesOutsideHoursOff', async () => {
  const body = await dashboardFor('workSchedule=off&outsideWorkHours=true', jobHours);

  expect(body.workSchedule).toBeUndefined();
  expect(body.dayHours).toBe(24);
});
