import { expect, test } from 'vitest';
import { createHolidayPlaceUseCases, InMemoryHolidayPlaces } from '#src/domain/index.ts';

const holidayPlaces = new InMemoryHolidayPlaces(
  [
    { code: 'PL', name: 'Poland' },
    { code: 'AT', name: 'Austria' },
  ],
  {
    AT: [
      { code: 'AT-9', name: 'Wien' },
      { code: 'AT-2', name: 'Kärnten' },
    ],
  },
);

const useCases = createHolidayPlaceUseCases({ holidayPlaces });

test('countriesAreListedByName', () => {
  expect(useCases.countries().map(({ code }) => code)).toEqual(['AT', 'PL']);
});

test('regionsAreListedByName', () => {
  expect(useCases.regionsOf('AT').map(({ code }) => code)).toEqual(['AT-2', 'AT-9']);
});

test('aCountryWithoutRegionsListsNone', () => {
  expect(useCases.regionsOf('PL')).toEqual([]);
});
