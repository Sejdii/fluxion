import { expect, test } from 'vitest';
import { createHolidayPlaceUseCases, InMemoryHolidayPlaces } from '#src/domain/index.ts';
import { holidayPlaceRoutes } from '#src/http/index.ts';
import { hosted } from '#test/http/hosted.ts';

const holidayPlaces = new InMemoryHolidayPlaces([{ code: 'DE', name: 'Germany' }], {
  DE: [{ code: 'DE-BY', name: 'Bayern' }],
});

const api = hosted(holidayPlaceRoutes(createHolidayPlaceUseCases({ holidayPlaces })));

async function answerOf(path: string) {
  const response = await api(path);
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
