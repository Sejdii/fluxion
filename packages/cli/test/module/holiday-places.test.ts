import { InMemoryHolidayPlaces } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { composeDashboard, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';

test('theApiListsTheHolidayCountries', async () => {
  const holidayPlaces = new InMemoryHolidayPlaces([{ code: 'DE', name: 'Germany' }]);
  const api = dashboardServer(await composeDashboard(adaptersOver({ holidayPlaces }), {}), '/srv/web');

  const response = await api.request('/api/holiday-countries');

  expect([response.status, await response.json()]).toEqual([200, { countries: [{ code: 'DE', name: 'Germany' }] }]);
});
