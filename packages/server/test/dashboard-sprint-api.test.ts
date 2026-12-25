import type { DashboardUseCases, ShownSprint, SprintUseCases } from '@fluxion/core';
import { expect, test } from 'vitest';
import { createDashboardServer } from '../src/index.js';
import { fakeSprint } from '../../core/test/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';

const SET = { start: '2026-05-04', end: '2026-05-15' };
const SHOWN: ShownSprint = { sprint: SET, current: { since: '2026-05-18', until: '2026-05-31' }, days: 14 };

function apiOver(sprint: Partial<SprintUseCases>, dashboard: Partial<DashboardUseCases> = {}) {
  return createDashboardServer(fakeDependencies({ sprint: fakeSprint(sprint), dashboard }), {
    staticRoot: '/srv/web',
    metricOptions: [],
  });
}

function put(api: ReturnType<typeof apiOver>, body: unknown, query = '') {
  return api.request(`/api/sprint${query}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function answerOf(response: Response) {
  return { status: response.status, body: (await response.json()) as unknown };
}

test('withNoSprintSetTheApiAnswersNoSprint', async () => {
  const api = apiOver({ show: () => Promise.resolve(undefined) });

  const answer = await answerOf(await api.request('/api/sprint'));

  expect(answer).toEqual({ status: 200, body: { sprint: null } });
});

test('aSprintIsReadBackWithTheCurrentSprintInFull', async () => {
  const api = apiOver({ show: () => Promise.resolve(SHOWN) });

  const answer = await answerOf(await api.request('/api/sprint'));

  expect(answer).toEqual({ status: 200, body: { sprint: SHOWN } });
});

test('writingASprintPassesTheDatesOnAndAnswersTheCurrentSprint', async () => {
  const requests: unknown[] = [];
  const api = apiOver({
    set: (start, end, timeZone) => {
      requests.push({ start, end, timeZone });
      return Promise.resolve(SHOWN);
    },
  });

  const answer = await answerOf(await put(api, SET));

  expect({ answer, requests }).toEqual({
    answer: { status: 200, body: { sprint: SHOWN } },
    requests: [{ ...SET, timeZone: undefined }],
  });
});

test('theTimeZoneIsTheRequestedOneElseThatOfTheDashboard', async () => {
  const zones: (string | undefined)[] = [];
  const show = (timeZone?: string) => {
    zones.push(timeZone);
    return Promise.resolve(SHOWN);
  };
  const api = apiOver({ show }, { timeZone: 'Europe/Warsaw' });

  await api.request('/api/sprint');
  await api.request('/api/sprint?timezone=Pacific/Auckland');

  expect(zones).toEqual(['Europe/Warsaw', 'Pacific/Auckland']);
});

test('aBodyWithoutDatesIsABadRequest', async () => {
  const api = apiOver({});

  expect((await put(api, { start: '2026-05-04' })).status).toBe(400);
});
