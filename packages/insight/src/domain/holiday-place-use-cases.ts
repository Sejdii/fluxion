import type { HolidayPlace, HolidayPlaces } from '#src/domain/calendar/holiday-places.ts';

export type HolidayPlaceUseCases = HolidayPlaces;

export interface HolidayPlaceUseCasePorts {
  holidayPlaces: HolidayPlaces;
}

function byName(places: HolidayPlace[]): HolidayPlace[] {
  return places.toSorted((first, second) => first.name.localeCompare(second.name, 'en'));
}

export function createHolidayPlaceUseCases({ holidayPlaces }: HolidayPlaceUseCasePorts): HolidayPlaceUseCases {
  return {
    countries: () => byName(holidayPlaces.countries()),
    regionsOf: (country) => byName(holidayPlaces.regionsOf(country)),
  };
}
