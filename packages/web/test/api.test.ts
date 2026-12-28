import { expect, test, vi } from 'vitest';
import { fetchGroupResult, fetchServerTimeZone } from '../src/api.ts';
import type { Query } from '../src/query.ts';

const query: Omit<Query, 'onlyAuthor'> = {
  repos: ['app'],
  since: '2025-01-01',
  until: '2026-11-22',
  period: 'monthly',
};

function respond(status: number, body: string) {
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
}

test.each([502, 504])('gatewayTimeout%iSuggestsAShorterTimeRange', async (status) => {
  respond(status, '<html>Bad gateway</html>');

  await expect(fetchGroupResult('pr', query, false)).rejects.toThrow(/large.*shorter time range/i);
});

test('otherNonJsonFailuresReportTheStatus', async () => {
  respond(500, 'oops');

  await expect(fetchGroupResult('pr', query, false)).rejects.toThrow('Request failed with HTTP 500');
});

test('jsonErrorBodiesKeepTheirMessage', async () => {
  respond(400, JSON.stringify({ error: 'bad range' }));

  await expect(fetchGroupResult('pr', query, false)).rejects.toThrow('bad range');
});

test('jsonFailuresWithoutAnErrorFieldStillFail', async () => {
  respond(504, JSON.stringify({ message: 'timeout' }));

  await expect(fetchGroupResult('pr', query, false)).rejects.toThrow(/shorter time range/);
});

test('aServerStartedWithoutATimeZoneHasNone', async () => {
  respond(200, JSON.stringify({}));

  await expect(fetchServerTimeZone()).resolves.toBeNull();
});
