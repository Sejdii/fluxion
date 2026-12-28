import { bundledPublicHolidays } from '@fluxion/insight/adapters';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';

async function answerOf(path: string) {
  const adapters = adaptersOver({ holidayPlaces: bundledPublicHolidays() });
  const api = dashboardServer(await composeDashboard(adapters, {}), '/srv/web');
  const response = await api.request(path);
  return { status: response.status, body: (await response.json()) as unknown };
}

test('theApiListsTheCountriesOfTheBundledHolidays', async () => {
  expect(await answerOf('/api/holiday-countries')).toMatchObject({
    status: 200,
    body: { countries: expect.arrayContaining([{ code: 'PL', name: 'Poland' }]) },
  });
});
