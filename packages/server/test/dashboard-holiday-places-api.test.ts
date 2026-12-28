import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

const api = createDashboardServer(
  fakeDependencies({
    holidayPlaces: {
      countries: () => [{ code: 'DE', name: 'Germany' }],
      regionsOf: (country) => [{ code: `${country}-BY`, name: 'Bayern' }],
    },
  }),
  { staticRoot: '/srv/web' },
);

async function answerOf(path: string) {
  const response = await api.request(path);
  return { status: response.status, body: (await response.json()) as unknown };
}

test('theHolidayCountriesAreListed', async () => {
  expect(await answerOf('/api/holiday-countries')).toEqual({
    status: 200,
    body: { countries: [{ code: 'DE', name: 'Germany' }] },
  });
});

test('theRegionsOfACountryAreListed', async () => {
  expect(await answerOf('/api/holiday-countries/DE/regions')).toEqual({
    status: 200,
    body: { regions: [{ code: 'DE-BY', name: 'Bayern' }] },
  });
});
